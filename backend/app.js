import express from 'express'
import cors from 'cors'
import jwt from 'jsonwebtoken'
import { randomBytes, randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { balances, split, suggestions } from './money.js'

const covers = ['coast', 'city', 'hills']
function label(value, max) {
  return typeof value === 'string' && value.trim().length <= max && value.trim()
}

function details(group) {
  const net = balances(group)
  return {
    id: group._id,
    name: group.name,
    cover: group.cover,
    memberIds: group.memberIds,
    expenses: group.expenses
      .slice()
      .reverse()
      .map((e) => ({ ...e, shares: split(e.amount, group.memberIds) })),
    payments: group.payments.slice().reverse(),
    balances: net,
    suggestions: suggestions(net),
    updatedAt: group.updatedAt,
  }
}

export function createApp(db) {
  const app = express()
  const api = express.Router()
  const users = db.collection('users')
  const groups = db.collection('groups')
  const secret = process.env.JWT_SECRET || randomBytes(32)
  const password = process.env.DEMO_PASSWORD
  app.disable('x-powered-by')
  if (process.env.CLIENT_ORIGIN) {
    const origin = new URL(process.env.CLIENT_ORIGIN).origin
    api.use(
      cors({
        origin: [origin],
        methods: ['GET', 'POST'],
        allowedHeaders: ['Authorization', 'Content-Type'],
      }),
    )
  }
  api.use(express.json({ limit: '16kb' }))
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    req.body ??= {}
    next()
  })
  api.get('/health', async (req, res) => {
    await db.command({ ping: 1 })
    res.json({ status: 'ok' })
  })
  api.get('/users', async (req, res) => {
    const profiles = await users
      .find({}, { projection: { name: 1 } })
      .sort({ name: 1 })
      .toArray()
    res.json({
      users: profiles.map((u) => ({ id: u._id, name: u.name })),
      passwordRequired: Boolean(password),
    })
  })
  api.post('/login', async (req, res) => {
    const { userId } = req.body
    if (typeof userId !== 'string' || !userId) return res.status(400).json({ message: 'Choose a user.' })
    if ((password && req.body.password !== password) || !(await users.findOne({ _id: userId }))) {
      return res.status(401).json({ message: 'Check your profile or password.' })
    }
    res.json({ token: jwt.sign({}, secret, { subject: userId, expiresIn: '8h' }), userId })
  })
  api.use((req, res, next) => {
    try {
      const token = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
      req.userId = jwt.verify(token, secret, { algorithms: ['HS256'] }).sub
    } catch {
      return res.status(401).json({ message: 'Sign in again to continue.' })
    }
    next()
  })

  api.get('/groups', async (req, res) => {
    const mine = await groups.find({ memberIds: req.userId }).sort({ updatedAt: -1 }).toArray()
    res.json(mine.map(details))
  })
  api.post('/groups', async (req, res) => {
    const { memberIds, cover = 'coast' } = req.body
    const name = label(req.body.name, 60)
    if (!name) return res.status(400).json({ message: 'Enter a group name up to 60 characters.' })
    if (!covers.includes(cover)) return res.status(400).json({ message: 'Choose a valid cover.' })
    if (!Array.isArray(memberIds) || memberIds.some((id) => typeof id !== 'string')) {
      return res.status(400).json({ message: 'Choose group members from the list.' })
    }
    const ids = [...new Set([req.userId, ...memberIds])]
    if (ids.length < 2 || (await users.countDocuments({ _id: { $in: ids } })) !== ids.length) {
      return res
        .status(400)
        .json({ message: 'Include at least one other registered member. Check all member IDs.' })
    }
    const group = {
      _id: randomUUID(),
      name,
      cover,
      memberIds: ids,
      updatedAt: new Date(),
      expenses: [],
      payments: [],
      revision: 0,
    }
    await groups.insertOne(group)
    res.status(201).json(details(group))
  })
  api.use('/groups/:id', async (req, res, next) => {
    const group = await groups.findOne({ _id: req.params.id })
    if (!group) return res.status(404).json({ message: 'Group not found.' })
    if (!group.memberIds.includes(req.userId)) {
      return res.status(403).json({ message: 'Only group members can access this group.' })
    }
    req.group = group
    next()
  })
  api.get('/groups/:id', (req, res) => res.json(details(req.group)))

  // One atomic append. Reject a stale write if someone changed the ledger
  // after we checked the balances, so simultaneous payments cannot overpay.
  async function append(group, field, entry, res) {
    const now = new Date()
    const updated = await groups.findOneAndUpdate(
      { _id: group._id, revision: group.revision },
      {
        $push: { [field]: { ...entry, id: randomUUID(), createdAt: now } },
        $inc: { revision: 1 },
        $set: { updatedAt: now },
      },
      { returnDocument: 'after' },
    )
    if (!updated)
      return res.status(409).json({ message: 'Someone updated the group. Refresh before retrying.' })
    res.status(201).json(details(updated))
  }
  api.post('/groups/:id/expenses', async (req, res) => {
    const { amount, paidBy } = req.body
    const description = label(req.body.description, 100)
    if (!description)
      return res.status(400).json({ message: 'Enter a description up to 100 characters.' })
    if (!Number.isSafeInteger(amount) || amount < 100 || amount > 10000000) {
      return res.status(400).json({ message: 'Enter ₹1 to ₹1,00,000 in whole paise.' })
    }
    if (!req.group.memberIds.includes(paidBy))
      return res.status(400).json({ message: 'The payer must be a member.' })
    await append(req.group, 'expenses', { description, amount, paidBy }, res)
  })
  api.post('/groups/:id/payments', async (req, res) => {
    const { from, to, amount } = req.body
    const group = req.group
    if (from === to || ![from, to].every((id) => group.memberIds.includes(id))) {
      return res.status(400).json({ message: 'Choose two different group members.' })
    }
    const net = balances(group)
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > Math.min(-net[from], net[to])) {
      return res
        .status(400)
        .json({ message: 'Payment must be positive and within both outstanding balances.' })
    }
    await append(group, 'payments', { from, to, amount }, res)
  })
  api.use((req, res) => res.status(404).json({ message: 'Unknown API route.' }))
  app.use('/api', api)
  const root = fileURLToPath(new URL('../frontend/dist/', import.meta.url))
  app.use(express.static(root))
  app.use((error, req, res, next) => {
    if (error.status === 400 || error.status === 413) {
      return res.status(400).json({ message: 'Send a valid JSON body up to 16 KB.' })
    }
    console.error(error.name, error.code)
    res.status(500).json({ message: 'Unable to complete the request. Please try again.' })
  })
  return app
}

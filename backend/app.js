import express from 'express'
import cors from 'cors'
import jwt from 'jsonwebtoken'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import groups from './routes/groups.js'

export function createApp(db) {
  const app = express()
  const api = express.Router()
  const { User, Group } = db.models
  Object.assign(app.locals, { User, Group, secret: process.env.JWT_SECRET || randomBytes(32) })
  const password = process.env.DEMO_PASSWORD
  app.disable('x-powered-by')
  if (process.env.CLIENT_ORIGIN) {
    const origin = new URL(process.env.CLIENT_ORIGIN).origin
    api.use(
      cors({
        origin: [origin],
        methods: ['GET', 'POST', 'PATCH', 'DELETE'],
        allowedHeaders: ['Authorization', 'Content-Type', 'If-Match'],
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
    await db.db.command({ ping: 1 })
    res.json({ status: 'ok' })
  })
  api.get('/users', async (req, res) => {
    const profiles = await User.find().sort({ name: 1 })
    res.json({
      users: profiles.map((u) => ({ id: u._id, name: u.name })),
      passwordRequired: Boolean(password),
    })
  })
  api.post('/login', async (req, res) => {
    const { userId } = req.body
    if (typeof userId !== 'string' || !userId) return res.status(400).json({ message: 'Choose a user.' })
    if ((password && req.body.password !== password) || !(await User.exists({ _id: userId }))) {
      return res.status(401).json({ message: 'Check your profile or password.' })
    }
    res.json({ token: jwt.sign({}, app.locals.secret, { subject: userId, expiresIn: '8h' }), userId })
  })
  api.use('/groups', groups)
  api.use((req, res) => res.status(404).json({ message: 'Unknown API route.' }))
  app.use('/api', api)
  app.use(express.static(fileURLToPath(new URL('../frontend/dist/', import.meta.url))))
  app.use((error, req, res, next) => {
    if (error.name === 'VersionError')
      return res.status(409).json({ message: 'Someone updated this group. Reload before trying again.' })
    if (error.name === 'ValidationError')
      return res.status(400).json({ message: 'Check the group and expense details.' })
    if (error.status === 400 || error.status === 413)
      return res.status(400).json({ message: 'Send a valid JSON body up to 16 KB.' })
    console.error(error.name, error.code)
    res.status(500).json({ message: 'Unable to complete the request. Please try again.' })
  })
  return app
}

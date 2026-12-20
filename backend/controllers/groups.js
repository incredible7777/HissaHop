import { balances, split, suggestions } from '../money.js'
import { covers } from '../models/Group.js'
import { markDemoInitialized } from '../demo.js'

function details(doc) {
  const group = doc.toObject()
  const net = balances(group)
  return {
    id: group._id,
    name: group.name,
    cover: group.cover,
    memberIds: group.memberIds,
    expenses: group.expenses.reverse().map((e) => {
      const participantIds = e.participantIds ?? group.memberIds
      return { ...e, participantIds, shares: split(e.amount, participantIds) }
    }),
    payments: group.payments.reverse(),
    balances: net,
    suggestions: suggestions(net),
    updatedAt: group.updatedAt,
    revision: group.revision,
  }
}

function label(value, max) {
  return typeof value === 'string' && value.trim().length <= max && value.trim()
}

export async function list(req, res) {
  const groups = await req.app.locals.Group.find({ memberIds: req.userId }).sort({ updatedAt: -1 })
  res.json(groups.map(details))
}

export function show(req, res) {
  res.json(details(req.group))
}

export async function create(req, res) {
  const { User, Group } = req.app.locals
  const { memberIds, cover = 'coast' } = req.body
  const name = label(req.body.name, 60)
  if (!name) return res.status(400).json({ message: 'Enter a group name up to 60 characters.' })
  if (!covers.includes(cover)) return res.status(400).json({ message: 'Choose a valid cover.' })
  if (!Array.isArray(memberIds) || memberIds.some((id) => typeof id !== 'string')) {
    return res.status(400).json({ message: 'Choose group members from the list.' })
  }
  const ids = [...new Set([req.userId, ...memberIds])]
  if (ids.length < 2 || (await User.countDocuments({ _id: { $in: ids } })) !== ids.length) {
    return res
      .status(400)
      .json({ message: 'Select at least one other person and check all member IDs.' })
  }
  const group = await Group.create({ name, cover, memberIds: ids })
  res.status(201).json(details(group))
}

// Mongoose checks the revision again during save, so racing writes cannot
// overwrite each other between the membership check and the database update.
async function save(group, res, status = 200) {
  group.updatedAt = new Date()
  await group.save()
  res.status(status).json(details(group))
}

export async function editGroup(req, res) {
  const { group, body } = req
  if (
    !Object.keys(body).length ||
    Object.keys(body).some((k) => !['name', 'cover', 'addMemberIds'].includes(k))
  ) {
    return res.status(400).json({ message: 'Change the group name, cover or add new members.' })
  }
  const name = label(body.name === undefined ? group.name : body.name, 60)
  const cover = body.cover === undefined ? group.cover : body.cover
  if (!name) return res.status(400).json({ message: 'Enter a group name up to 60 characters.' })
  if (!covers.includes(cover)) return res.status(400).json({ message: 'Choose a valid cover.' })
  if (body.addMemberIds !== undefined) {
    const ids = body.addMemberIds
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.some((id) => typeof id !== 'string' || group.memberIds.includes(id)) ||
      new Set(ids).size !== ids.length ||
      (await req.app.locals.User.countDocuments({ _id: { $in: ids } })) !== ids.length
    ) {
      return res.status(400).json({ message: 'Choose new members from the remaining users.' })
    }
    // Capture the original order before appending anyone, in the same atomic save.
    for (const expense of group.expenses) {
      expense.participantIds ??= [...group.memberIds]
    }
    group.memberIds.push(...ids)
  }
  group.set({ name, cover })
  await save(group, res)
}

export async function removeGroup(req, res) {
  const { _id, revision } = req.group
  // Older installs may delete a sample trip before running the updated seed script.
  if (_id.startsWith('demo-')) await markDemoInitialized(req.app.locals.Group.db)
  const result = await req.app.locals.Group.deleteOne({ _id, revision, memberIds: req.userId })
  if (!result.deletedCount) {
    return res.status(409).json({ message: 'This group has changed. Reload before trying again.' })
  }
  res.json({ id: _id, deleted: true })
}

export async function saveExpense(req, res) {
  const { group, body } = req
  const expenseId = req.params.expenseId
  const entry = group.expenses.find((e) => e.id === expenseId)
  if (expenseId && !entry) return res.status(404).json({ message: 'Expense not found.' })
  if (
    !Object.keys(body).length ||
    Object.keys(body).some((k) => !['description', 'amount', 'paidBy'].includes(k))
  ) {
    return res.status(400).json({ message: 'Provide a description, amount or payer.' })
  }
  const { description, amount, paidBy } = { ...entry?.toObject(), ...body }
  const text = label(description, 100)
  if (!text) return res.status(400).json({ message: 'Enter a description up to 100 characters.' })
  if (!Number.isSafeInteger(amount) || amount < 100 || amount > 10000000) {
    return res.status(400).json({ message: 'Enter ₹1 to ₹1,00,000 in whole paise.' })
  }
  const participants = entry?.participantIds ?? group.memberIds
  if (typeof paidBy !== 'string' || !participants.includes(paidBy)) {
    return res.status(400).json({ message: 'Choose someone who shared this expense as the payer.' })
  }
  const fields = { description: text, amount, paidBy }
  if (entry) entry.set({ ...fields, editedAt: new Date() })
  else group.expenses.push({ ...fields, participantIds: [...group.memberIds] })
  await save(group, res, entry ? 200 : 201)
}

export async function removeExpense(req, res) {
  const index = req.group.expenses.findIndex((e) => e.id === req.params.expenseId)
  if (index === -1) return res.status(404).json({ message: 'Expense not found.' })
  req.group.expenses.splice(index, 1)
  await save(req.group, res)
}

export async function recordPayment(req, res) {
  const { from, to, amount } = req.body
  const group = req.group
  if (from === to || ![from, to].every((id) => typeof id === 'string' && group.memberIds.includes(id))) {
    return res.status(400).json({ message: 'Choose two different group members.' })
  }
  const net = balances(group)
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > Math.min(-net[from], net[to])) {
    return res
      .status(400)
      .json({ message: 'Payment must be positive and within both outstanding balances.' })
  }
  group.payments.push({ from, to, amount })
  await save(group, res, 201)
}

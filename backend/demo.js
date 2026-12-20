const users = [
  { _id: 'atulya', name: 'Atulya' },
  { _id: 'kabir', name: 'Kabir Mehta' },
  { _id: 'riya', name: 'Riya Nair' },
]
const groups = [
  {
    _id: 'demo-goa',
    name: 'Goa getaway',
    cover: 'coast',
    memberIds: ['atulya', 'kabir', 'riya'],
    items: [
      ['Airport cab', 120000, 'kabir', 95],
      ['Beachside stay', 780000, 'atulya', 72],
      ['Scooter rental', 135000, 'riya', 30],
      ['Dinner at the shack', 165000, 'kabir', 2],
    ],
  },
  {
    _id: 'demo-home',
    name: 'Flat 402',
    cover: 'city',
    memberIds: ['riya', 'atulya'],
    items: [
      ['Wi-Fi bill', 90000, 'atulya', 125],
      ['Groceries', 235000, 'riya', 5],
    ],
  },
  {
    _id: 'demo-hills',
    name: 'Manali trek',
    cover: 'hills',
    memberIds: ['kabir', 'atulya', 'riya'],
    items: [
      ['Bus tickets', 360000, 'atulya', 168],
      ['Campsite', 480000, 'kabir', 120],
      ['Trek guide', 240000, 'riya', 48],
    ],
  },
]

const marker = { _id: 'demo-groups-v1' }

export function demoInitialized(db) {
  return db.collection('setup').findOne(marker)
}

export function markDemoInitialized(db) {
  return db
    .collection('setup')
    .updateOne(marker, { $setOnInsert: { seededAt: new Date() } }, { upsert: true })
}

export async function seedDemo(db) {
  for (const user of users) {
    await db.models.User.updateOne({ _id: user._id }, { $setOnInsert: user }, { upsert: true })
  }
  await db.models.Group.init()
  // Sample groups are initial data, not permanent records. Never restore a
  // deleted trip during a Render restart or a Vercel cold start.
  if (await demoInitialized(db)) return
  for (const { items, ...group } of groups) {
    const expenses = items.map(([description, amount, paidBy, hours], i) => ({
      id: group._id + '-' + i,
      description,
      amount,
      paidBy,
      participantIds: [...group.memberIds],
      createdAt: new Date(Date.now() - hours * 3600000),
    }))
    await db.models.Group.updateOne(
      { _id: group._id },
      {
        $setOnInsert: {
          ...group,
          expenses,
          payments: [],
          revision: 0,
          updatedAt: expenses.at(-1).createdAt,
        },
      },
      { upsert: true },
    )
  }
  await markDemoInitialized(db)
}

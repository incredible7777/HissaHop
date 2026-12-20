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

export async function seedDemo(db) {
  for (const user of users) {
    await db.collection('users').updateOne({ _id: user._id }, { $setOnInsert: user }, { upsert: true })
  }
  await db.collection('groups').createIndex({ memberIds: 1, updatedAt: -1 })
  for (const { items, ...group } of groups) {
    const expenses = items.map(([description, amount, paidBy, hours], i) => ({
      id: group._id + '-' + i,
      description,
      amount,
      paidBy,
      createdAt: new Date(Date.now() - hours * 3600000),
    }))
    await db.collection('groups').updateOne(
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
}

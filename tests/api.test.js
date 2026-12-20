import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { connect } from '../server/db.js'
import { createApp } from '../server/app.js'

test('authenticated group, expense and settlement lifecycle in MongoDB', async (t) => {
  const { client } = await connect()
  const db = client.db('hissahop_test_' + randomUUID().replaceAll('-', ''))
  const origin = 'https://hissahop.example'
  process.env.CLIENT_ORIGIN = origin
  const server = createApp(db).listen(0, '127.0.0.1')
  t.after(async () => {
    server.close()
    try {
      await db.dropDatabase()
    } finally {
      await client.close()
    }
  })
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port + '/api/'
  const health = await fetch(base + 'health')
  assert.deepEqual(await health.json(), { status: 'ok' })
  for (const caller of [origin, 'https://other.example']) {
    const preflight = await fetch(base + 'groups', {
      method: 'OPTIONS',
      headers: {
        Origin: caller,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Content-Type,Authorization',
      },
    })
    assert.equal(preflight.headers.get('access-control-allow-origin'), caller === origin ? origin : null)
  }
  await db.collection('users').insertMany(['a', 'b', 'c'].map((id) => ({ _id: id, name: id })))

  async function request(path, status, token, body) {
    const res = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await res.json()
    assert.equal(res.status, status, path + ': ' + (data.message || res.status))
    return data
  }
  const login = async (userId) =>
    (await request('login', 200, null, { userId, password: process.env.DEMO_PASSWORD })).token
  const [a, b, c] = await Promise.all(['a', 'b', 'c'].map(login))
  await request('groups', 401)
  for (const memberIds of [[], ['a'], ['unknown'], ['a', 'a']]) {
    await request('groups', 400, a, { name: 'Test', memberIds })
  }
  const group = await request('groups', 201, a, { name: 'Trip', memberIds: ['b', 'b'] })
  const path = 'groups/' + group.id
  assert.deepEqual(group.memberIds, ['a', 'b'])
  assert.equal((await request('groups', 200, b)).length, 1)
  assert.deepEqual(await request('groups', 200, c), [])
  await request(path, 403, c)
  const expense = { description: 'Tea', amount: 101, paidBy: 'b' }
  const add = (status, patch) => request(path + '/expenses', status, a, { ...expense, ...patch })
  await request(path + '/expenses', 403, c, expense)
  for (const amount of ['100', 100.5, 99, 10000001]) await add(400, { amount })
  await add(400, { paidBy: 'c' })
  await add(400, { description: ' ' })
  await add(201, {})
  await add(201, { description: 'Taxi', amount: 10000000 })
  const updated = await request(path, 200, b)
  assert.equal(updated.expenses[0].description, 'Taxi')
  assert.deepEqual(updated.balances, { a: -5000051, b: 5000051 })
  const payment = updated.suggestions[0]
  const pay = (status, patch) => request(path + '/payments', status, a, { ...payment, ...patch })
  await request(path + '/payments', 403, c, payment)
  await pay(400, { amount: payment.amount + 1 })
  await pay(400, { from: 'b' })
  await pay(400, { to: 'c' })
  await pay(201, { amount: 1 })
  await pay(201, { amount: payment.amount - 1 })
  await pay(400, {})
  assert.deepEqual((await request(path, 200, b)).balances, { a: 0, b: 0 })
})

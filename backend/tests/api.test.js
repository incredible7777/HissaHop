import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { connect } from '../config/db.js'
import { createApp } from '../app.js'

test('any browser origin works by default and with CLIENT_ORIGIN=*', async (t) => {
  const original = process.env.CLIENT_ORIGIN
  t.after(() => {
    if (original === undefined) delete process.env.CLIENT_ORIGIN
    else process.env.CLIENT_ORIGIN = original
  })
  for (const setting of [undefined, '', '*']) {
    if (setting === undefined) delete process.env.CLIENT_ORIGIN
    else process.env.CLIENT_ORIGIN = setting
    const server = createApp({ models: {} }).listen(0, '127.0.0.1')
    t.after(() => server.close())
    await once(server, 'listening')
    const url = 'http://127.0.0.1:' + server.address().port + '/api/groups'
    for (const origin of ['http://localhost:5173', 'https://preview.example']) {
      const preflight = await fetch(url, {
        method: 'OPTIONS',
        headers: {
          Origin: origin,
          'Access-Control-Request-Method': 'PATCH',
          'Access-Control-Request-Headers': 'Authorization,Content-Type,If-Match',
        },
      })
      assert.equal(preflight.status, 204)
      assert.equal(preflight.headers.get('access-control-allow-origin'), '*')
      assert.equal(preflight.headers.get('access-control-allow-credentials'), null)
      const response = await fetch(url, { headers: { Origin: origin } })
      assert.equal(response.status, 401)
      assert.equal(response.headers.get('access-control-allow-origin'), '*')
    }
  }
})

test('authenticated group, expense and settlement lifecycle in MongoDB', async (t) => {
  const db = await connect('hissahop_test_' + randomUUID().replaceAll('-', ''))
  const origin = 'https://hissahop.example'
  process.env.CLIENT_ORIGIN = origin
  const server = createApp(db).listen(0, '127.0.0.1')
  t.after(async () => {
    server.close()
    try {
      await db.dropDatabase()
    } finally {
      await db.close()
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
        'Access-Control-Request-Method': 'PATCH',
        'Access-Control-Request-Headers': 'Content-Type,Authorization,If-Match',
      },
    })
    assert.equal(preflight.headers.get('access-control-allow-origin'), caller === origin ? origin : null)
    if (caller === origin) {
      assert.match(preflight.headers.get('access-control-allow-methods'), /PATCH,DELETE/)
      assert.match(preflight.headers.get('access-control-allow-headers'), /If-Match/i)
    }
  }
  await db.models.User.insertMany(['a', 'b', 'c'].map((id) => ({ _id: id, name: id })))

  async function request(path, status, token, body, method = body ? 'POST' : 'GET', revision) {
    const res = await fetch(base + path, {
      method,
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        ...(revision !== undefined && { 'If-Match': '"' + revision + '"' }),
      },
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
  await t.test(
    'members can rename a trip and change its cover without changing the split order',
    async () => {
      await request(path, 403, c, { name: 'Blocked' }, 'PATCH')
      for (const body of [{ name: '  ' }, { cover: 'bad' }, { memberIds: ['a', 'c'] }, {}]) {
        await request(path, 400, b, body, 'PATCH')
      }
      const edit = await request(path, 200, b, { name: '  Manali  ', cover: 'hills' }, 'PATCH')
      assert.equal(edit.name, 'Manali')
      assert.equal(edit.cover, 'hills')
      assert.deepEqual(edit.memberIds, ['a', 'b'])
      assert.equal(edit.expenses.length, 2)
    },
  )
  await t.test(
    'expense corrections preserve IDs, dates and repayments and reject stale deletes',
    async () => {
      const taxi = updated.expenses[0]
      const url = path + '/expenses/' + taxi.id
      const patch = { description: 'Cab', paidBy: 'a', amount: 201 }
      await request(url, 403, c, patch, 'PATCH')
      await request(url, 403, c, undefined, 'DELETE')
      await request(url + '-missing', 404, b, patch, 'PATCH')
      await request(url + '-missing', 404, b, undefined, 'DELETE')
      for (const invalid of [
        { amount: 99 },
        { paidBy: 'c' },
        { amount: 100.5 },
        { description: '' },
        { id: 'new' },
      ]) {
        await request(url, 400, b, invalid, 'PATCH')
      }
      const before = await request(path, 200, a)
      const after = await request(url, 200, b, patch, 'PATCH', before.revision)
      assert.equal(after.expenses[0].id, taxi.id)
      assert.equal(after.expenses[0].createdAt, taxi.createdAt)
      assert.equal(after.expenses[0].description, 'Cab')
      assert.deepEqual(after.balances, { a: 5000100, b: -5000100 })
      await request(url, 409, a, undefined, 'DELETE', before.revision)
      await request(url, 409, a, patch, 'PATCH', before.revision)
      const removed = await request(url, 200, a, undefined, 'DELETE', after.revision)
      assert.deepEqual(removed.balances, { a: 5000000, b: -5000000 })
      assert.deepEqual(removed.payments, before.payments)
      assert.equal(removed.expenses.length, 1)
      assert.equal(removed.expenses[0].description, 'Tea')
      assert.deepEqual(await request(path, 200, b), removed)
    },
  )
})

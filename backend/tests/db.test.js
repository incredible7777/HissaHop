import { test } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { connect } from '../config/db.js'

test('Atlas uses hissahop while local and test databases stay separate', async (t) => {
  const original = process.env.MONGODB_URI
  t.after(() => {
    if (original === undefined) delete process.env.MONGODB_URI
    else process.env.MONGODB_URI = original
  })
  // Inspect the options passed to Mongoose without connecting to a real cluster.
  const create = t.mock.method(mongoose, 'createConnection', () => ({
    asPromise: async () => ({ model() {} }),
  }))

  async function check(uri, expected, override) {
    process.env.MONGODB_URI = uri
    await connect(override)
    const [actualUri, options] = create.mock.calls.at(-1).arguments
    assert.equal(actualUri, uri)
    assert.equal(options.dbName, expected)
  }

  const atlas = 'mongodb+srv://demo:p%40ss@cluster.example.mongodb.net/?retryWrites=true&w=majority'
  await check(atlas, 'hissahop')
  await check('mongodb+srv://cluster.example.mongodb.net/oldname', 'hissahop')
  await check('mongodb://a.mongodb.net:27017,b.mongodb.net:27017/oldname', 'hissahop')
  await check('mongodb://127.0.0.1:27017', 'hissahop')
  await check('mongodb://127.0.0.1:27017/splitday', undefined)
  await check(atlas, 'hissahop_test_123', 'hissahop_test_123')
})

import { config } from 'dotenv'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { userSchema } from '../models/User.js'
import { groupSchema } from '../models/Group.js'

config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true })

function appDatabase(uri) {
  const [, , hosts, database] = uri.split('?')[0].split('/')
  const isAtlas = /\.mongodb\.net(?::\d+)?$/i.test(hosts)
  // Let Mongoose read an explicit self-hosted database name from the URI.
  return isAtlas || !database ? 'hissahop' : undefined
}

export async function connect(dbName) {
  if ((process.env.VERCEL || process.env.RENDER) && !process.env.MONGODB_URI) {
    throw new Error('Configure MONGODB_URI on the backend.')
  }
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017'
  const db = await mongoose
    .createConnection(uri, {
      dbName: dbName ?? appDatabase(uri),
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 10,
    })
    .asPromise()
  db.model('User', userSchema)
  db.model('Group', groupSchema)
  return db
}

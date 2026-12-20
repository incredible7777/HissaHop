import { config } from 'dotenv'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { userSchema } from '../models/User.js'
import { groupSchema } from '../models/Group.js'

config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true })

export async function connect(dbName) {
  if ((process.env.VERCEL || process.env.RENDER) && !process.env.MONGODB_URI) {
    throw new Error('Configure MONGODB_URI on the backend.')
  }
  const db = await mongoose
    .createConnection(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/hissahop', {
      ...(dbName && { dbName }),
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 10,
    })
    .asPromise()
  db.model('User', userSchema)
  db.model('Group', groupSchema)
  return db
}

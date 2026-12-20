import { config } from 'dotenv'
import { fileURLToPath } from 'node:url'
import { MongoClient } from 'mongodb'

config({ path: fileURLToPath(new URL('./.env', import.meta.url)), quiet: true })

export async function connect() {
  if ((process.env.VERCEL || process.env.RENDER) && !process.env.MONGODB_URI) {
    throw new Error('Configure MONGODB_URI on the backend.')
  }
  const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/hissahop', {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 10,
  })
  await client.connect()
  return { client, db: client.db() }
}

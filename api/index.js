import { createApp } from '../server/app.js'
import { connect } from '../server/db.js'
import { seedDemo } from '../server/demo.js'

// Share one connection pool and one initialization promise per warm Vercel instance.
let ready

async function initialize() {
  if (!process.env.JWT_SECRET || !process.env.MONGODB_URI) {
    throw new Error('Set JWT_SECRET and MONGODB_URI on the Vercel backend.')
  }
  const { client, db } = await connect()
  try {
    if (!(await db.collection('groups').findOne({ _id: 'demo-hills' }, { projection: { _id: 1 } }))) {
      await seedDemo(db)
    }
    return createApp(db)
  } catch (error) {
    await client.close()
    throw error
  }
}

export default async function handler(req, res) {
  ready ??= initialize().catch((error) => {
    ready = undefined
    throw error
  })
  try {
    const app = await ready
    return app(req, res)
  } catch (error) {
    console.error('API initialization failed', error.name, error.code)
    res.statusCode = 503
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ message: 'Check the server environment and database connection.' }))
  }
}

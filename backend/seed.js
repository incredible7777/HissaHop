import { connect } from './db.js'
import { seedDemo } from './demo.js'

const { client, db } = await connect()
try {
  await seedDemo(db)
  console.log('HissaHop demo profiles and groups are ready. Existing entries were preserved.')
} finally {
  await client.close()
}

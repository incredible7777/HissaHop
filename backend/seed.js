import { connect } from './config/db.js'
import { seedDemo } from './demo.js'

const db = await connect()
try {
  await seedDemo(db)
  console.log('HissaHop demo profiles and groups are ready. Existing entries were preserved.')
} finally {
  await db.close()
}

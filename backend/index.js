import { connect } from './db.js'
import { createApp } from './app.js'

const port = Number(process.env.PORT || 4000)
const host = process.env.RENDER ? '0.0.0.0' : '127.0.0.1'
if (process.env.RENDER && !process.env.JWT_SECRET) throw new Error('Configure JWT_SECRET on Render.')
const { db, client } = await connect()
const server = createApp(db).listen(port, host, () => {
  console.log('HissaHop listening on ' + host + ':' + port)
})
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => client.close()))
}

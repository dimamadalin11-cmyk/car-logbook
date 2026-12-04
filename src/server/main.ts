import { createServer } from './http.ts'

const port = Number(process.env.PORT ?? 8484)
const server = createServer({
  staticDir: process.env.STATIC_DIR ?? 'dist',
  dataDir: process.env.DATA_DIR ?? '/data',
})

server.listen(port, () => console.log(`car-logbook listening on ${port}`))
process.on('SIGTERM', () => server.close(() => process.exit(0)))

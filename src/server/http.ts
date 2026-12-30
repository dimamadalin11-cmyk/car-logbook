import { readFile } from 'node:fs/promises'
import { createServer as createHttpServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { isEmptyDataset, parseBackup } from '../shared/backup.ts'
import { buildCalendar } from '../shared/ics.ts'
import { feedEvents } from './feed.ts'
import { createStore } from './store.ts'

export interface ServerOptions {
  staticDir: string
  dataDir: string
  now?: () => Date
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}

function send(res: ServerResponse, status: number, type: string, body: string | Buffer, headers: Record<string, string> = {}) {
  res.writeHead(status, { 'content-type': type, 'x-content-type-options': 'nosniff', ...headers })
  res.end(body)
}

const MAX_BODY = 5 * 1024 * 1024

const sendJson = (res: ServerResponse, status: number, value: unknown) =>
  send(res, status, 'application/json', JSON.stringify(value), { 'cache-control': 'no-store' })

const notFound = (res: ServerResponse) => send(res, 404, 'text/plain', 'Not found')

/** The request body, or null when it is too large. The rest of a large body is read and dropped. */
function readBody(req: IncomingMessage): Promise<string | null> {
  return new Promise((done, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size <= MAX_BODY) return chunks.push(chunk)
      chunks.length = 0
      done(null)
    })
    req.on('end', () => done(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

async function serveStatic(root: string, pathname: string, res: ServerResponse) {
  const file = resolve(join(root, pathname === '/' ? 'index.html' : pathname))
  if (!file.startsWith(resolve(root) + sep)) return send(res, 404, 'text/plain', 'Not found')
  const cacheControl = pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'
  try {
    send(res, 200, TYPES[extname(file)] ?? 'application/octet-stream', await readFile(file), { 'cache-control': cacheControl })
  } catch {
    send(res, 404, 'text/plain', 'Not found')
  }
}

export function createServer(opts: ServerOptions): Server {
  const now = opts.now ?? (() => new Date())
  const store = createStore(opts.dataDir)

  async function upload(req: IncomingMessage, res: ServerResponse, lineageId: string) {
    // Requiring JSON makes browsers ask permission before any cross-site upload, which is never given.
    if (!req.headers['content-type']?.startsWith('application/json')) return sendJson(res, 415, { error: 'expected_json' })
    const body = await readBody(req)
    if (body === null) return sendJson(res, 413, { error: 'too_large' })
    let json: unknown
    try {
      json = JSON.parse(body)
    } catch {
      return sendJson(res, 400, { error: 'invalid' })
    }
    const parsed = parseBackup(json)
    if (!parsed.ok) return sendJson(res, 400, { error: parsed.reason })
    if (parsed.backup.lineageId !== lineageId) return sendJson(res, 400, { error: 'lineage_mismatch' })
    if (isEmptyDataset(parsed.backup.data)) return sendJson(res, 409, { error: 'empty' })
    return sendJson(res, 201, await store.save(parsed.backup, now()))
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    let pathname: string
    try {
      // Decoded without URL normalisation, so ".." attempts reach the root check.
      pathname = decodeURIComponent((req.url ?? '/').split('?')[0]!)
    } catch {
      return notFound(res)
    }
    if (pathname.includes('\0')) return notFound(res)

    const lineage = /^\/api\/backups\/([^/]+)$/.exec(pathname)
    if (req.method === 'PUT' && lineage) return upload(req, res, lineage[1]!)
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain', 'Method not allowed')

    if (pathname === '/health') return send(res, 200, 'application/json', '{"ok":true}')
    if (pathname === '/api/backups') return sendJson(res, 200, await store.list())
    const copy = /^\/api\/backups\/([^/]+)\/([^/]+)$/.exec(pathname)
    if (copy) {
      const backup = await store.read(copy[1]!, copy[2]!)
      return backup ? sendJson(res, 200, backup) : notFound(res)
    }
    const feed = /^\/feed\/([0-9a-f]+)\.ics$/.exec(pathname)
    if (feed) {
      const backup = await store.latestByFeedToken(feed[1]!)
      if (!backup) return notFound(res)
      const time = now()
      const events = feedEvents(backup.data, time)
      return send(res, 200, 'text/calendar; charset=utf-8', buildCalendar(events, time), { 'cache-control': 'no-store' })
    }
    if (pathname.startsWith('/api/') || pathname.startsWith('/feed/')) return notFound(res)
    return serveStatic(opts.staticDir, pathname, res)
  }

  return createHttpServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      console.error(error)
      if (!res.headersSent) send(res, 500, 'text/plain', 'Server error')
    })
  })
}

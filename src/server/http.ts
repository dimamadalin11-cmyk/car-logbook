import { readFile } from 'node:fs/promises'
import { createServer as createHttpServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'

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
}

function send(res: ServerResponse, status: number, type: string, body: string | Buffer, headers: Record<string, string> = {}) {
  res.writeHead(status, { 'content-type': type, 'x-content-type-options': 'nosniff', ...headers })
  res.end(body)
}

// Temporary calendar used for the iPhone checks; removed once the real feed exists.
function probeCalendar(now: Date, uid: string): string {
  const day = (offset: number) => new Date(now.getTime() + offset * 86_400_000).toISOString().slice(0, 10).replaceAll('-', '')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//car-logbook//probe//EN',
    'BEGIN:VEVENT',
    `UID:${uid}@car-logbook`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART;VALUE=DATE:${day(2)}`,
    `DTEND;VALUE=DATE:${day(3)}`,
    `SUMMARY:Car Logbook test (${uid})`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Car Logbook test',
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}

async function serveStatic(root: string, pathname: string, res: ServerResponse) {
  const file = resolve(join(root, pathname === '/' ? 'index.html' : pathname))
  if (!file.startsWith(resolve(root) + sep)) return send(res, 404, 'text/plain', 'Not found')
  try {
    send(res, 200, TYPES[extname(file)] ?? 'application/octet-stream', await readFile(file))
  } catch {
    send(res, 404, 'text/plain', 'Not found')
  }
}

export function createServer(opts: ServerOptions): Server {
  const now = opts.now ?? (() => new Date())

  async function handle(req: IncomingMessage, res: ServerResponse) {
    let pathname: string
    try {
      // Decoded without URL normalisation, so ".." attempts reach the root check.
      pathname = decodeURIComponent((req.url ?? '/').split('?')[0]!)
    } catch {
      return send(res, 404, 'text/plain', 'Not found')
    }
    if (pathname.includes('\0')) return send(res, 404, 'text/plain', 'Not found')
    if (req.method !== 'GET') return send(res, 405, 'text/plain', 'Method not allowed')
    if (pathname === '/health') return send(res, 200, 'application/json', '{"ok":true}')
    if (pathname === '/probe/feed.ics') return send(res, 200, 'text/calendar; charset=utf-8', probeCalendar(now(), 'probe-feed'))
    if (pathname === '/probe/one-off.ics') {
      return send(res, 200, 'text/calendar; charset=utf-8', probeCalendar(now(), 'probe-one-off'), {
        'content-disposition': 'attachment; filename="car-logbook-test.ics"',
      })
    }
    return serveStatic(opts.staticDir, pathname, res)
  }

  return createHttpServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      console.error(error)
      if (!res.headersSent) send(res, 500, 'text/plain', 'Server error')
    })
  })
}

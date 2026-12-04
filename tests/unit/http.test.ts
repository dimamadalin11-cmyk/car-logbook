import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { createServer } from '../../src/server/http.ts'

let root: string
let port: number
let server: ReturnType<typeof createServer>

// Raw request: fetch() would normalise "/../" before it reaches the server.
function get(path: string): Promise<{ status: number; headers: Record<string, unknown>; body: string }> {
  return new Promise((resolve, reject) => {
    request({ port, path }, (res) => {
      let body = ''
      res.on('data', (chunk) => (body += chunk))
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }))
    })
      .on('error', reject)
      .end()
  })
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'clb-http-'))
  await mkdir(join(root, 'dist'))
  await writeFile(join(root, 'dist', 'index.html'), '<title>Car Logbook</title>')
  await writeFile(join(root, 'package.json'), '{"secret":true}')
  server = createServer({ staticDir: join(root, 'dist'), dataDir: join(root, 'data'), now: () => new Date('2026-12-04T10:00:00Z') })
  await new Promise<void>((resolve) => server.listen(0, resolve))
  port = (server.address() as AddressInfo).port
})

afterAll(async () => {
  server.close()
  await rm(root, { recursive: true, force: true })
})

describe('server skeleton', () => {
  test('health check', async () => {
    const res = await get('/health')
    expect(res.status).toBe(200)
    expect(JSON.parse(res.body)).toEqual({ ok: true })
  })

  test('serves the built app at /', async () => {
    const res = await get('/')
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toContain('text/html')
    expect(res.body).toContain('Car Logbook')
  })

  test.each(['/../package.json', '/%2e%2e/package.json', '/%2e%2e%2fpackage.json'])('does not serve files outside the app: %s', async (path) => {
    const res = await get(path)
    expect(res.status).toBe(404)
    expect(res.body).not.toContain('secret')
  })

  test('a malformed address does not crash the server', async () => {
    expect((await get('/%E0%A4%A')).status).toBe(404)
    expect((await get('/health')).status).toBe(200)
  })

  test.each(['/probe/feed.ics', '/probe/one-off.ics'])('probe calendar %s', async (path) => {
    const res = await get(path)
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toMatch(/^text\/calendar/)
    expect(res.body).toContain('BEGIN:VALARM')
    expect(res.body).toContain('DTSTART;VALUE=DATE:20261206')
  })

  test('the one-off probe downloads as a file', async () => {
    expect((await get('/probe/one-off.ics')).headers['content-disposition']).toMatch(/^attachment/)
  })
})

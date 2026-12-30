import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { createServer } from '../../src/server/http.ts'
import { backup, LINEAGE_A, LINEAGE_B, TOKEN } from './fixtures.ts'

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
  await mkdir(join(root, 'dist', 'assets'), { recursive: true })
  await writeFile(join(root, 'dist', 'index.html'), '<title>Car Logbook</title>')
  await writeFile(join(root, 'dist', 'font.woff2'), 'woff2data')
  await writeFile(join(root, 'dist', 'assets', 'app-abc.js'), 'console.log(1)')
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
    expect(res.headers['cache-control']).toBe('no-cache')
    expect(res.body).toContain('Car Logbook')
  })

  test('serves woff2 fonts with the right MIME type and caches hashed assets', async () => {
    const font = await get('/font.woff2')
    expect(font.status).toBe(200)
    expect(font.headers['content-type']).toBe('font/woff2')
    expect(font.headers['x-content-type-options']).toBe('nosniff')
    expect(font.headers['cache-control']).toBe('no-cache')

    const asset = await get('/assets/app-abc.js')
    expect(asset.status).toBe(200)
    expect(asset.headers['cache-control']).toBe('public, max-age=31536000, immutable')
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
})

const url = (path: string) => `http://localhost:${port}${path}`
const put = (lineage: string, body: string) =>
  fetch(url(`/api/backups/${lineage}`), { method: 'PUT', headers: { 'content-type': 'application/json' }, body })

describe('backup API and feed', () => {
  test('refuses invalid, mismatched, empty and oversized uploads', async () => {
    expect((await put(LINEAGE_A, '{')).status).toBe(400)
    expect((await put(LINEAGE_A, '{"formatVersion":1}')).status).toBe(400)
    expect((await put(LINEAGE_B, JSON.stringify(backup(LINEAGE_A)))).status).toBe(400)
    const empty = backup()
    empty.data = { ...empty.data, cars: [], entries: [], reminders: [], readings: [] }
    expect((await put(LINEAGE_A, JSON.stringify(empty))).status).toBe(409)
    expect((await put(LINEAGE_A, ' '.repeat(5 * 1024 * 1024 + 1))).status).toBe(413)
    expect(await (await fetch(url('/api/backups'))).json()).toEqual([])
  })

  test('refuses a body that is not declared as JSON', async () => {
    const res = await fetch(url(`/api/backups/${LINEAGE_A}`), { method: 'PUT', body: JSON.stringify(backup()) })
    expect(res.status).toBe(415)
  })

  test('stores, lists and returns a backup', async () => {
    const res = await put(LINEAGE_A, JSON.stringify(backup()))
    expect(res.status).toBe(201)
    const saved = await res.json()
    expect(saved).toEqual({ id: '2026-12-04T10-00-00-000Z', storedAt: '2026-12-04T10:00:00.000Z' })
    const list = await (await fetch(url('/api/backups'))).json()
    expect(list).toMatchObject([{ lineageId: LINEAGE_A, id: saved.id, cars: 1 }])
    expect(await (await fetch(url(`/api/backups/${LINEAGE_A}/${saved.id}`))).json()).toEqual(backup())
    expect((await fetch(url(`/api/backups/${LINEAGE_A}/2000-01-01T00-00-00-000Z`))).status).toBe(404)
    expect((await get(`/api/backups/${LINEAGE_A}/..%2f..%2fpackage`)).status).toBe(404)
  })

  test('the feed follows the latest backup', async () => {
    await put(LINEAGE_A, JSON.stringify(backup(LINEAGE_A, '2027-01-15')))
    const first = await fetch(url(`/feed/${TOKEN}.ics`))
    expect(first.status).toBe(200)
    expect(first.headers.get('content-type')).toMatch(/^text\/calendar/)
    expect(await first.text()).toContain('DTSTART;VALUE=DATE:20270115')
    await put(LINEAGE_A, JSON.stringify(backup(LINEAGE_A, '2027-03-01')))
    expect(await (await fetch(url(`/feed/${TOKEN}.ics`))).text()).toContain('DTSTART;VALUE=DATE:20270301')
  })

  test('the feed is empty in one-off mode', async () => {
    const oneOff = backup()
    oneOff.data.prefs.calendarMode = 'oneoff'
    await put(LINEAGE_A, JSON.stringify(oneOff))
    const text = await (await fetch(url(`/feed/${TOKEN}.ics`))).text()
    expect(text).toContain('BEGIN:VCALENDAR')
    expect(text).not.toContain('BEGIN:VEVENT')
  })

  test('an unknown token is not found, and nothing allows cross-origin reads', async () => {
    expect((await fetch(url(`/feed/${'ef'.repeat(32)}.ics`))).status).toBe(404)
    for (const path of ['/health', '/api/backups', `/feed/${TOKEN}.ics`]) {
      expect((await fetch(url(path))).headers.get('access-control-allow-origin')).toBeNull()
    }
  })
})

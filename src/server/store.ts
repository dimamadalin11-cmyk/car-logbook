import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseBackup, UUID, type BackupFile, type BackupInfo } from '../shared/backup.ts'
import { selectForDeletion } from './retention.ts'

const ID = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z$/
const toId = (time: Date) => time.toISOString().replace(/[:.]/g, '-')
const toIso = (id: string) => id.replace(ID, '$1T$2:$3:$4.$5Z')

/** A folder that is not there yet holds nothing. Any other storage error must not look like that. */
const names = (path: string): Promise<string[]> =>
  readdir(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return []
    throw error
  })

export function createStore(dataDir: string) {
  const root = join(dataDir, 'backups')
  let queue: Promise<unknown> = Promise.resolve()

  /** Ids in a lineage folder, newest first. */
  async function ids(lineageId: string): Promise<string[]> {
    return (await names(join(root, lineageId))).filter((n) => n.endsWith('.json') && ID.test(n.slice(0, -5))).map((n) => n.slice(0, -5)).sort().reverse()
  }

  async function lineages(): Promise<string[]> {
    return (await names(root)).filter((n) => UUID.test(n))
  }

  async function read(lineageId: string, id: string): Promise<BackupFile | null> {
    if (!UUID.test(lineageId) || !ID.test(id)) return null
    try {
      const parsed = parseBackup(JSON.parse(await readFile(join(root, lineageId, `${id}.json`), 'utf8')))
      return parsed.ok ? parsed.backup : null
    } catch {
      return null
    }
  }

  async function write(backup: BackupFile, now: Date) {
    if (!UUID.test(backup.lineageId)) throw new Error('Invalid lineage id')
    const folder = join(root, backup.lineageId)
    await mkdir(folder, { recursive: true })
    // The latest upload must sort newest, even if the server clock stands still or goes back.
    const [newest] = await ids(backup.lineageId)
    const earliest = newest ? Date.parse(toIso(newest)) + 1 : 0
    const id = toId(new Date(Math.max(now.getTime(), earliest)))
    const target = join(folder, `${id}.json`)
    await writeFile(`${target}.tmp`, JSON.stringify(backup), { flush: true })
    await rename(`${target}.tmp`, target)
    const files = (await ids(backup.lineageId)).map((i) => ({ id: i, storedAt: new Date(toIso(i)) }))
    for (const old of selectForDeletion(files)) await rm(join(folder, `${old}.json`), { force: true })
    return { id, storedAt: toIso(id) }
  }

  return {
    read,
    /** Saves are run one at a time so pruning never races another write. */
    save(backup: BackupFile, now: Date): Promise<{ id: string; storedAt: string }> {
      const result = queue.then(() => write(backup, now))
      queue = result.catch(() => {})
      return result
    },
    async list(): Promise<BackupInfo[]> {
      const out: BackupInfo[] = []
      for (const lineageId of await lineages()) {
        for (const id of await ids(lineageId)) {
          const backup = await read(lineageId, id)
          if (!backup) continue
          const { cars, entries, reminders } = backup.data
          out.push({ lineageId, id, storedAt: toIso(id), cars: cars.length, entries: entries.length, reminders: reminders.length })
        }
      }
      return out.sort((a, b) => b.id.localeCompare(a.id))
    },
    async latestByFeedToken(token: string): Promise<BackupFile | null> {
      let best: { id: string; backup: BackupFile } | null = null
      for (const lineageId of await lineages()) {
        for (const id of await ids(lineageId)) {
          const backup = await read(lineageId, id)
          if (!backup) continue
          if (backup.data.prefs.feedToken === token && (!best || id > best.id)) best = { id, backup }
          break // only the newest readable copy of a lineage counts
        }
      }
      return best?.backup ?? null
    },
  }
}

export type Store = ReturnType<typeof createStore>

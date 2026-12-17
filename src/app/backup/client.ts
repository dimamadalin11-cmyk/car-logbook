import { parseBackup, type BackupFile, type BackupInfo } from '../../shared/backup.ts'
import type { Repo } from '../db/repo.ts'

export type UploadResult = 'uploaded' | 'skipped_empty' | 'skipped_clean' | 'unreachable' | 'rejected'

const TIMEOUT_MS = 15_000

export async function buildBackup(repo: Repo, now: Date): Promise<BackupFile> {
  const { meta, data } = await repo.snapshot()
  return { formatVersion: 1, createdAt: now.toISOString(), lineageId: meta.lineageId, data }
}

export async function uploadIfNeeded(deps: { repo: Repo; fetch: typeof fetch; now: () => Date; force?: boolean }): Promise<UploadResult> {
  const { repo, now } = deps
  if (await repo.isEmpty()) return 'skipped_empty'
  const { meta, data } = await repo.snapshot()
  // Asked for by hand, it sends anyway: the lab may have lost the copy this phone remembers.
  if (meta.dirtySince === null && !deps.force) return 'skipped_clean'
  const backup: BackupFile = { formatVersion: 1, createdAt: now().toISOString(), lineageId: meta.lineageId, data }
  let response: Response
  try {
    response = await deps.fetch(`/api/backups/${backup.lineageId}`, {
      method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(backup), signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    return 'unreachable'
  }
  // A proxy answering for a lab that is down is not a refusal.
  if ([502, 503, 504].includes(response.status)) return 'unreachable'
  if (response.status !== 201) {
    await repo.markRefused(backup.createdAt)
    return 'rejected'
  }
  await repo.markBackedUp(meta.revision, backup.createdAt)
  return 'uploaded'
}

/** The copies kept on the home lab, newest first. Throws when the lab cannot be reached. */
export async function listBackups(send: typeof fetch): Promise<BackupInfo[]> {
  const response = await send('/api/backups', { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`Listing backups failed (${response.status})`)
  return (await response.json()) as BackupInfo[]
}

export async function restore(info: BackupInfo, deps: { repo: Repo; fetch: typeof fetch }): Promise<void> {
  const response = await deps.fetch(`/api/backups/${info.lineageId}/${info.id}`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`Reading the backup failed (${response.status})`)
  const parsed = parseBackup(await response.json())
  if (!parsed.ok) throw new Error(`The backup is ${parsed.reason}`)
  await deps.repo.replaceAll(parsed.backup.data, { restoreAnswered: true, lastBackupAt: info.storedAt })
}

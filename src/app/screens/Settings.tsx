import { useState, type ChangeEvent } from 'react'
import { parseBackup, type BackupInfo } from '../../shared/backup.ts'
import type { Dataset, Prefs } from '../../shared/types.ts'
import { buildBackup, listBackups, type UploadResult } from '../backup/client.ts'
import { backUpNow } from '../backup/useAutoBackup.ts'
import type { Meta } from '../db/db.ts'
import { repo } from '../db/repo.ts'
import { downloadFile } from '../download.ts'
import { formatDateTime, today } from '../format.ts'
import { Field } from './Field.tsx'
import { BackupList } from './RestoreOffer.tsx'

const CURRENCIES = ['EUR', 'RON', 'GBP', 'USD', 'CHF', 'PLN', 'HUF']
const RESULTS: Record<UploadResult, string> = {
  uploaded: 'Backed up.',
  skipped_empty: 'Nothing to back up yet.',
  skipped_clean: 'Already backed up.',
  unreachable: 'The home lab could not be reached. Check that Tailscale is on.',
  rejected: 'The home lab refused the backup. Export a backup file to keep a copy.',
}

export function Settings({ data, meta }: { data: Dataset; meta: Meta }) {
  const [message, setMessage] = useState('')
  const [copies, setCopies] = useState<BackupInfo[] | null>(null)
  const { prefs } = data
  const feed = `${location.origin}/feed/${prefs.feedToken}.ics`
  const save = (patch: Partial<Prefs>) => void repo.savePrefs(patch).catch(() => setMessage('The setting could not be saved.'))

  async function showBackups() {
    setMessage('')
    try {
      setCopies(await listBackups(window.fetch.bind(window)))
    } catch {
      setMessage(RESULTS.unreachable)
    }
  }

  async function exportFile() {
    const backup = await buildBackup(repo, new Date())
    downloadFile(`car-logbook-${today()}.json`, 'application/json', JSON.stringify(backup))
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    setMessage('')
    try {
      let json: unknown = null
      try {
        json = JSON.parse(await file.text())
      } catch {
        // Not JSON; reported as an invalid file below.
      }
      const parsed = parseBackup(json)
      if (!parsed.ok) {
        return setMessage(parsed.reason === 'newer_version'
          ? 'That file comes from a newer version of Car Logbook. Update the app first. Nothing was changed.'
          : 'That file is not a Car Logbook backup. Nothing was changed.')
      }
      if (!window.confirm(`Replace the data on this phone with the file from ${formatDateTime(parsed.backup.createdAt)}?`)) return
      await repo.replaceAll(parsed.backup.data, { restoreAnswered: true })
      setMessage('Imported.')
    } catch {
      setMessage('The file could not be imported. Nothing was changed.')
    } finally {
      input.value = '' // so the same file can be picked again
    }
  }

  return (
    <>
      <h1>Settings</h1>
      {message && <p role="status">{message}</p>}

      <h2>Backup</h2>
      <p>Last backup: {meta.lastBackupAt ? formatDateTime(meta.lastBackupAt) : 'never'}</p>
      {meta.dirtySince && <p className="meta">Changes not yet backed up, since {formatDateTime(meta.dirtySince)}.</p>}
      <div className="actions">
        <button onClick={() => void backUpNow().then((result) => setMessage(RESULTS[result]), () => setMessage('The backup failed. Try again.'))}>Back up now</button>
        <button onClick={() => void showBackups()}>Show backups</button>
        <button onClick={() => void exportFile().catch(() => setMessage('The file could not be made.'))}>Export backup file</button>
      </div>
      {copies && (copies.length === 0
        ? <p>No backups on the home lab yet.</p>
        : <BackupList copies={copies} onRestored={() => { setCopies(null); setMessage('Restored.') }} />)}
      <Field label="Import a backup file"><input type="file" accept=".json,application/json" onChange={(e) => void importFile(e)} /></Field>

      <h2>Calendar</h2>
      <Field label="Calendar reminders">
        <select value={prefs.calendarMode} onChange={(e) => save({ calendarMode: e.target.value as Prefs['calendarMode'] })}>
          <option value="feed">Subscribed calendar (updates itself)</option>
          <option value="oneoff">One file per reminder</option>
        </select>
      </Field>
      {prefs.calendarMode === 'feed' ? (
        <>
          <Field label="Calendar address"><input readOnly value={feed} onFocus={(e) => e.target.select()} /></Field>
          <p><a href={feed.replace(/^https?:/, 'webcal:')}>Subscribe</a></p>
          <p className="meta">Tap Subscribe, or copy the address and open iPhone Settings, Calendar accounts, Add Account, Other, Add Subscribed Calendar. Keep alerts on. The calendar shows your last backup.</p>
        </>
      ) : (
        <p className="meta">Use "Add to calendar" on the Due next screen. If you subscribed before, remove that calendar in iPhone Settings to avoid double events.</p>
      )}

      <h2>Money</h2>
      <Field label="Currency">
        <select value={prefs.currency} onChange={(e) => save({ currency: e.target.value })}>
          {[...new Set([prefs.currency, ...CURRENCIES])].map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </Field>
    </>
  )
}

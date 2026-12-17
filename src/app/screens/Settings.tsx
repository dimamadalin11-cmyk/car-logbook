import { useState, type ChangeEvent } from 'react'
import { isEmptyDataset, parseBackup, type BackupInfo } from '../../shared/backup.ts'
import type { Dataset, Language, Prefs } from '../../shared/types.ts'
import { buildBackup, listBackups } from '../backup/client.ts'
import { backUpNow } from '../backup/useAutoBackup.ts'
import type { Meta } from '../db/db.ts'
import { repo } from '../db/repo.ts'
import { downloadFile } from '../download.ts'
import { currencyName, formatDateTime, today } from '../format.ts'
import { t } from '../i18n.ts'
import { Field } from './Field.tsx'
import { BackupList } from './RestoreOffer.tsx'

const CURRENCIES = ['EUR', 'RON', 'GBP', 'USD', 'CHF', 'PLN', 'HUF']
export function Settings({ data, meta }: { data: Dataset; meta: Meta }) {
  const [message, setMessage] = useState('')
  const [copies, setCopies] = useState<BackupInfo[] | null>(null)
  const { prefs } = data
  const feed = `${location.origin}/feed/${prefs.feedToken}.ics`
  const save = (patch: Partial<Prefs>) => void repo.savePrefs(patch).catch(() => setMessage(t.settings.saveFailed))

  async function showBackups() {
    setMessage('')
    try {
      setCopies(await listBackups(window.fetch.bind(window)))
    } catch {
      setMessage(t.settings.results.unreachable)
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
        return setMessage(parsed.reason === 'newer_version' ? t.settings.newerFile : t.settings.notABackup)
      }
      if (!window.confirm(t.settings.confirmImport(formatDateTime(parsed.backup.createdAt)))) return
      await repo.replaceAll(parsed.backup.data, { restoreAnswered: true })
      setMessage(t.settings.imported)
    } catch {
      setMessage(t.settings.importFailed)
    } finally {
      input.value = '' // so the same file can be picked again
    }
  }

  return (
    <>
      <h1>{t.settings.title}</h1>
      {message && <p role="status">{message}</p>}
      <Field label={t.settings.language}>
        {/* Each language names itself, so it can be found from either one. A message in the old language is cleared. */}
        <select value={prefs.language ?? 'en'} onChange={(e) => { setMessage(''); save({ language: e.target.value as Language }) }}>
          <option value="en">English</option>
          <option value="ro">Română</option>
        </select>
      </Field>

      <h2>{t.settings.backup}</h2>
      <p>{t.settings.lastBackup(meta.lastBackupAt ? formatDateTime(meta.lastBackupAt) : null)}</p>
      {meta.dirtySince && <p className="meta">{t.settings.dirtySince(formatDateTime(meta.dirtySince))}</p>}
      {meta.refusedAt && !isEmptyDataset(data) && message !== t.settings.results.rejected && <p className="error">{t.settings.results.rejected}</p>}
      <div className="actions">
        <button onClick={() => void backUpNow(true).then((result) => setMessage(t.settings.results[result]), () => setMessage(t.settings.backUpFailed))}>{t.settings.backUpNow}</button>
        <button onClick={() => void showBackups()}>{t.settings.showBackups}</button>
        <button onClick={() => void exportFile().catch(() => setMessage(t.settings.exportFailed))}>{t.settings.exportFile}</button>
      </div>
      {copies && (copies.length === 0
        ? <p>{t.settings.noBackups}</p>
        : <BackupList copies={copies} onRestored={() => { setCopies(null); setMessage(t.settings.restored) }} />)}
      <Field label={t.settings.importField}><input type="file" accept=".json,application/json" onChange={(e) => void importFile(e)} /></Field>

      <h2>{t.settings.calendar}</h2>
      <Field label={t.settings.calendarMode}>
        <select value={prefs.calendarMode} onChange={(e) => save({ calendarMode: e.target.value as Prefs['calendarMode'] })}>
          <option value="feed">{t.settings.feedOption}</option>
          <option value="oneoff">{t.settings.oneoffOption}</option>
        </select>
      </Field>
      {prefs.calendarMode === 'feed' ? (
        <>
          <Field label={t.settings.feedAddress}><input readOnly value={feed} onFocus={(e) => e.target.select()} /></Field>
          <p><a href={feed.replace(/^https?:/, 'webcal:')}>{t.settings.subscribe}</a></p>
          <p className="meta">{t.settings.feedHelp}</p>
        </>
      ) : (
        <p className="meta">{t.settings.oneoffHelp}</p>
      )}

      <h2>{t.settings.money}</h2>
      <Field label={t.settings.currency}>
        <select value={prefs.currency} onChange={(e) => save({ currency: e.target.value })}>
          {[...new Set([prefs.currency, ...CURRENCIES])].map((c) => <option key={c} value={c}>{currencyName(c)}</option>)}
        </select>
      </Field>
    </>
  )
}

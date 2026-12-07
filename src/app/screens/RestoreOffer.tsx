import { useState } from 'react'
import type { BackupInfo } from '../../shared/backup.ts'
import { restore } from '../backup/client.ts'
import { repo } from '../db/repo.ts'
import { formatDateTime } from '../format.ts'

/** Dated copies on the home lab; picking one replaces the data on the phone after a confirmation. */
export function BackupList({ copies, onRestored }: { copies: BackupInfo[]; onRestored: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function pick(copy: BackupInfo) {
    if (!window.confirm(`Replace the data on this phone with the backup from ${formatDateTime(copy.storedAt)}?`)) return
    setBusy(true)
    setError('')
    try {
      await restore(copy, { repo, fetch: window.fetch.bind(window) })
      onRestored()
    } catch {
      setError('That backup could not be restored. Nothing was changed.')
    }
    setBusy(false)
  }

  return (
    <>
      {error && <p role="alert" className="error">{error}</p>}
      <ul className="list">
        {copies.map((copy) => (
          <li key={`${copy.lineageId}/${copy.id}`}>
            <button className="row" disabled={busy} onClick={() => void pick(copy)}>
              <span><strong>{formatDateTime(copy.storedAt)}</strong><small>{copy.cars} cars · {copy.entries} entries · {copy.reminders} reminders</small></span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

export function RestoreOffer({ copies }: { copies: BackupInfo[] }) {
  return (
    <>
      <h1>Restore your logbook?</h1>
      <p>Your home lab has backups. Pick one to restore, or start empty. The old backups are kept either way.</p>
      <BackupList copies={copies} onRestored={() => {}} />
      <button onClick={() => void repo.setMeta({ restoreAnswered: true })}>Start empty</button>
    </>
  )
}

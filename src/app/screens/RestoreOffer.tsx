import { useState } from 'react'
import type { BackupInfo } from '../../shared/backup.ts'
import { restore } from '../backup/client.ts'
import { repo } from '../db/repo.ts'
import { formatDateTime } from '../format.ts'
import { t } from '../i18n.ts'

/** Dated copies on the home lab; picking one replaces the data on the phone after a confirmation. */
export function BackupList({ copies, onRestored }: { copies: BackupInfo[]; onRestored: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function pick(copy: BackupInfo) {
    if (!window.confirm(t.restore.confirm(formatDateTime(copy.storedAt)))) return
    setBusy(true)
    setError('')
    try {
      await restore(copy, { repo, fetch: window.fetch.bind(window) })
      onRestored()
    } catch {
      setError(t.restore.failed)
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
              <span><strong>{formatDateTime(copy.storedAt)}</strong><small>{t.restore.counts(copy.cars, copy.entries, copy.reminders)}</small></span>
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
      <h1>{t.restore.title}</h1>
      <p>{t.restore.intro}</p>
      <BackupList copies={copies} onRestored={() => {}} />
      <button onClick={() => void repo.setMeta({ restoreAnswered: true })}>{t.restore.startEmpty}</button>
    </>
  )
}

import { useState, type FormEvent } from 'react'
import { restartInterval, setNextFixed } from '../../shared/due.ts'
import { conflictsWithHistory } from '../../shared/mileage.ts'
import type { Dataset, Reminder, ServiceEntry } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { formatDate, formatKm, parseKm } from '../format.ts'
import { t } from '../i18n.ts'
import { Field } from './Field.tsx'

/** Reminders a newly logged entry could move on. An entry older than the last service moves nothing back. */
export const matchingReminders = (data: Dataset, entry: ServiceEntry) =>
  data.reminders.filter((r) => r.carId === entry.carId && r.matches === entry.type && (r.rule.kind === 'fixed' || entry.date >= r.rule.lastDoneDate))

export function RestartOffer({ data, entry, reminder, onDone }: { data: Dataset; entry: ServiceEntry; reminder: Reminder; onDone: (entry: ServiceEntry) => void }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const { rule } = reminder
  const needsKm = rule.kind === 'interval' && rule.km !== null && entry.odometerKm === null

  async function submit(event: FormEvent) {
    event.preventDefault()
    try {
      if (rule.kind === 'fixed') {
        if (!text) return setError(t.restart.chooseNext)
        await repo.saveReminder(setNextFixed(reminder, text))
        return onDone(entry)
      }
      let done = entry
      if (needsKm) {
        const km = parseKm(text)
        if (km === null || km === 'invalid') return setError(t.common.wholeKm)
        const others = data.readings.filter((r) => r.carId === entry.carId && r.entryId !== entry.id)
        if (conflictsWithHistory(others, entry.date, km) && !window.confirm(t.common.notFitOther(formatKm(km)))) return
        done = { ...entry, odometerKm: km }
        await repo.saveEntry(done)
      }
      await repo.saveReminder(restartInterval(reminder, done))
      onDone(done)
    } catch {
      setError(t.restart.updateFailed)
    }
  }

  /** For a one-off: the history entry stays, the reminder goes. */
  async function remove() {
    try {
      await repo.deleteReminder(reminder.id)
      onDone(entry)
    } catch {
      setError(t.restart.removeFailed)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1>{reminder.title}</h1>
      <p>{t.restart.saved} {rule.kind === 'fixed' ? t.restart.setFor(formatDate(rule.dueDate)) : t.restart.countFrom(formatDate(entry.date))}</p>
      {rule.kind === 'fixed' && <Field label={t.restart.nextDate}><input type="date" value={text} onChange={(e) => setText(e.target.value)} /></Field>}
      {needsKm && <Field label={t.restart.odometerThen}><input value={text} onChange={(e) => setText(e.target.value)} inputMode="numeric" /></Field>}
      {error && <p role="alert" className="error">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary">{rule.kind === 'fixed' ? t.restart.setNext : t.restart.restart}</button>
        <button type="button" onClick={() => onDone(entry)}>{t.restart.notNow}</button>
        {rule.kind === 'fixed' && <button type="button" className="danger" onClick={remove}>{t.restart.remove}</button>}
      </div>
    </form>
  )
}

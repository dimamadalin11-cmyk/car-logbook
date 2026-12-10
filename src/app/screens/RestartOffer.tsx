import { useState, type FormEvent } from 'react'
import { restartInterval, setNextFixed } from '../../shared/due.ts'
import { conflictsWithHistory } from '../../shared/mileage.ts'
import type { Dataset, Reminder, ServiceEntry } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { formatDate, formatKm, parseKm } from '../format.ts'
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
        if (!text) return setError('Choose the next due date.')
        await repo.saveReminder(setNextFixed(reminder, text))
        return onDone(entry)
      }
      let done = entry
      if (needsKm) {
        const km = parseKm(text)
        if (km === null || km === 'invalid') return setError('Enter the odometer as whole kilometres.')
        const others = data.readings.filter((r) => r.carId === entry.carId && r.entryId !== entry.id)
        if (conflictsWithHistory(others, entry.date, km) && !window.confirm(`${formatKm(km)} does not fit your other readings. Save it anyway?`)) return
        done = { ...entry, odometerKm: km }
        await repo.saveEntry(done)
      }
      await repo.saveReminder(restartInterval(reminder, done))
      onDone(done)
    } catch {
      setError('The reminder could not be updated. Try again.')
    }
  }

  /** For a one-off: the history entry stays, the reminder goes. */
  async function remove() {
    try {
      await repo.deleteReminder(reminder.id)
      onDone(entry)
    } catch {
      setError('The reminder could not be removed. Try again.')
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1>{reminder.title}</h1>
      <p>Entry saved. {rule.kind === 'fixed' ? `This reminder is set for ${formatDate(rule.dueDate)}.` : `Count the next one from ${formatDate(entry.date)}?`}</p>
      {rule.kind === 'fixed' && <Field label="Next due date"><input type="date" value={text} onChange={(e) => setText(e.target.value)} /></Field>}
      {needsKm && <Field label="Odometer then (km)"><input value={text} onChange={(e) => setText(e.target.value)} inputMode="numeric" /></Field>}
      {error && <p role="alert" className="error">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary">{rule.kind === 'fixed' ? 'Set next date' : 'Restart interval'}</button>
        <button type="button" onClick={() => onDone(entry)}>Not now</button>
        {rule.kind === 'fixed' && <button type="button" className="danger" onClick={remove}>No next date, remove reminder</button>}
      </div>
    </form>
  )
}

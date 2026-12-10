import { useState, type FormEvent } from 'react'
import { isEmptyDataset } from '../../shared/backup.ts'
import { diffDays } from '../../shared/dates.ts'
import { computeDue } from '../../shared/due.ts'
import { conflictsWithHistory, latestReading } from '../../shared/mileage.ts'
import type { Dataset, DueResult, Reading, Reminder } from '../../shared/types.ts'
import { downloadReminder } from '../calendarFile.ts'
import { repo, type Meta } from '../db/repo.ts'
import { formatDate, formatKm, parseKm, today } from '../format.ts'
import { Icon } from '../Icon.tsx'
import { reminderProgress, type Progress } from '../progress.ts'
import { Field } from './Field.tsx'
import { Gauge } from './Gauge.tsx'

const RANK: Record<DueResult['status'], number> = { overdue: 0, due_now: 1, upcoming: 2, unknown: 3 }
const LABEL: Record<DueResult['status'], string> = { overdue: 'Overdue', due_now: 'Due now', upcoming: 'Upcoming', unknown: 'No date yet' }

function OdometerPrompt({ carId, readings }: { carId: string; readings: Reading[] }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const last = latestReading(readings)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const km = parseKm(text)
    if (km === null || km === 'invalid') return setError('Enter the odometer as whole kilometres.')
    if (conflictsWithHistory(readings, today(), km) && !window.confirm(`${formatKm(km)} does not fit your earlier readings. Save it anyway?`)) return
    try {
      await repo.saveReading({ id: crypto.randomUUID(), carId, date: today(), km, entryId: null })
      setText('')
      setError('')
    } catch {
      setError('The reading could not be saved. Try again.')
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <p>To estimate the km date, add an odometer reading. It takes two readings at least 14 days apart.</p>
      {last && <p className="meta">Last reading {formatKm(last.km)} on {formatDate(last.date)}</p>}
      <Field label="Odometer now (km)"><input value={text} onChange={(e) => setText(e.target.value)} inputMode="numeric" /></Field>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="submit">Save reading</button>
    </form>
  )
}

function Bar({ reminder, progress }: { reminder: Reminder; progress: Progress | null }) {
  if (!progress) return null
  const percent = Math.round(progress.share * 100)
  return (
    <div className={`bar ${progress.tone}`} role="progressbar" aria-label={reminder.rule.kind === 'fixed' ? `${reminder.title}, time until due` : `${reminder.title} used up`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <i style={{ width: `${percent}%` }} />
    </div>
  )
}

function Calendar({ data, reminder, due }: { data: Dataset; reminder: Reminder; due: DueResult }) {
  const [error, setError] = useState('')
  const { exportedDue } = reminder

  async function add() {
    try {
      downloadReminder(data, reminder)
      await repo.saveReminder({ ...reminder, exportedDue: due.dueDate })
    } catch {
      setError('The calendar file could not be made. Try again.')
    }
  }

  return (
    <>
      {exportedDue && exportedDue !== due.dueDate && <p className="error">Calendar out of date: it still shows {formatDate(exportedDue)}.</p>}
      {exportedDue && exportedDue === due.dueDate && <p className="meta">Added to calendar for {formatDate(exportedDue)}</p>}
      {error && <p role="alert" className="error">{error}</p>}
      {due.dueDate && <div className="actions"><button onClick={add}>Add to calendar</button></div>}
    </>
  )
}

export function DueNext({ data, meta }: { data: Dataset; meta: Meta }) {
  const stale = !isEmptyDataset(data) && meta.dirtySince !== null && diffDays(meta.dirtySince.slice(0, 10), today()) > 14
  const items = data.reminders
    .map((reminder) => {
      const readings = data.readings.filter((r) => r.carId === reminder.carId)
      return { reminder, readings, due: computeDue(reminder, readings, today()), progress: reminderProgress(reminder, readings, today()) }
    })
    .sort((a, b) => RANK[a.due.status] - RANK[b.due.status] || (a.due.dueDate ?? '').localeCompare(b.due.dueDate ?? ''))

  return (
    <>
      <h1>Due next</h1>
      {stale && <p role="alert" className="error">Changes since {formatDate(meta.dirtySince!.slice(0, 10))} are not backed up. Open Settings.</p>}
      <Gauge data={data} />
      {items.length === 0 && <p>Nothing to show yet. Add a reminder under Reminders.</p>}
      <ul className="list" aria-label="Due next">
        {items.map(({ reminder, readings, due, progress }) => (
          <li key={reminder.id} className={`entry due-${due.status}`}>
            <div className="title">
              <Icon name={reminder.matches ?? 'bell'} />
              <h2>{reminder.title}</h2>
            </div>
            <p className="meta">{data.cars.find((c) => c.id === reminder.carId)?.name}</p>
            <p>
              <strong>{due.status === 'upcoming' && progress?.tone === 'amber' ? 'Soon' : LABEL[due.status]}</strong>
              {due.dueDate && ` · ${formatDate(due.dueDate)}`}
              {due.estimated && ' (estimated)'}
            </p>
            <Bar reminder={reminder} progress={progress} />
            {due.needsOdometer && <OdometerPrompt carId={reminder.carId} readings={readings} />}
            {data.prefs.calendarMode === 'oneoff' && <Calendar data={data} reminder={reminder} due={due} />}
          </li>
        ))}
      </ul>
    </>
  )
}

import { useState } from 'react'
import { isEmptyDataset } from '../../shared/backup.ts'
import { diffDays } from '../../shared/dates.ts'
import { computeDue } from '../../shared/due.ts'
import type { Car, Dataset, DueResult, Reading, Reminder } from '../../shared/types.ts'
import { downloadReminder } from '../calendarFile.ts'
import { repo, type Meta } from '../db/repo.ts'
import { formatDate, formatNumber, today } from '../format.ts'
import { Icon } from '../Icon.tsx'
import { t } from '../i18n.ts'
import { reminderProgress, type Progress } from '../progress.ts'
import { Gauge } from './Gauge.tsx'
import { OdometerForm } from './OdometerForm.tsx'

const RANK: Record<DueResult['status'], number> = { overdue: 0, due_now: 1, upcoming: 2, unknown: 3 }

function Bar({ reminder, progress }: { reminder: Reminder; progress: Progress | null }) {
  if (!progress) return null
  const percent = Math.round(progress.share * 100)
  return (
    <div className={`bar ${progress.tone}`} role="progressbar" aria-label={reminder.rule.kind === 'fixed' ? t.dueNext.timeUntilDue(reminder.title) : t.dueNext.usedUp(reminder.title)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <i style={{ width: `${percent}%` }} />
    </div>
  )
}

function Days({ left }: { left: number }) {
  return <><b>{formatNumber(left)}</b> <small>{t.dueNext.days(left)}</small></>
}

function Calendar({ data, reminder, due }: { data: Dataset; reminder: Reminder; due: DueResult }) {
  const [error, setError] = useState('')
  const { exportedDue } = reminder

  async function add() {
    try {
      downloadReminder(data, reminder)
      await repo.saveReminder({ ...reminder, exportedDue: due.dueDate })
    } catch {
      setError(t.dueNext.calendarFailed)
    }
  }

  return (
    <>
      {exportedDue && exportedDue !== due.dueDate && <p className="error">{t.dueNext.calendarStale(formatDate(exportedDue))}</p>}
      {exportedDue && exportedDue === due.dueDate && <p className="meta">{t.dueNext.calendarAdded(formatDate(exportedDue))}</p>}
      {error && <p role="alert" className="error">{error}</p>}
      {due.dueDate && <div className="actions"><button onClick={add}>{t.dueNext.addToCalendar}</button></div>}
    </>
  )
}

export function DueNext({ data, meta, car, onPick, onDone }: { data: Dataset; meta: Meta; car: Car | undefined; onPick: (carId: string) => void; onDone: (reminder: Reminder) => void }) {
  const stale = !isEmptyDataset(data) && meta.dirtySince !== null && diffDays(meta.dirtySince.slice(0, 10), today()) > 14
  const refused = !isEmptyDataset(data) && !!meta.refusedAt
  const items = data.reminders
    .map((reminder) => {
      const readings = data.readings.filter((r) => r.carId === reminder.carId)
      return { reminder, readings, due: computeDue(reminder, readings, today()), progress: reminderProgress(reminder, readings, today()) }
    })
    .sort((a, b) => RANK[a.due.status] - RANK[b.due.status] || (a.due.dueDate ?? '').localeCompare(b.due.dueDate ?? ''))

  return (
    <>
      <h1 className={car && 'hidden'}>{t.dueNext.title}</h1>
      {car && <Gauge data={data} car={car} onPick={onPick} />}
      {stale && <p role="alert" className="error">{t.dueNext.notBackedUp(formatDate(meta.dirtySince!.slice(0, 10)))}</p>}
      {refused && <p role="alert" className="error">{t.settings.results.rejected}</p>}
      {items.length === 0 && <p>{t.dueNext.empty}</p>}
      <ul className="list" aria-label={t.dueNext.title}>
        {items.map(({ reminder, readings, due, progress }) => {
          const late = due.status === 'overdue' || due.status === 'due_now'
          const soon = due.status === 'upcoming' && progress?.tone === 'amber'
          return (
            <li key={reminder.id} className={`due${late ? ' late' : soon ? ' soon' : ''}`}>
              <div className="due-row">
                <span className="tile">
                  {late ? <Icon name="warning" /> : due.dueDate ? <Days left={diffDays(today(), due.dueDate)} /> : <Icon name={reminder.matches ?? 'bell'} />}
                </span>
                <div>
                  <h2>{reminder.title}</h2>
                  <p className="meta">{data.cars.find((c) => c.id === reminder.carId)?.name}</p>
                  <p>
                    <strong>{soon ? t.dueNext.soon : t.dueNext.status[due.status]}</strong>
                    {due.dueDate && ` · ${formatDate(due.dueDate)}`}
                    {due.estimated && ` ${t.dueNext.estimated}`}
                  </p>
                </div>
                <button onClick={() => onDone(reminder)}>{t.dueNext.done}</button>
              </div>
              <Bar reminder={reminder} progress={progress} />
              {due.needsOdometer && (
                <>
                  <p>{t.dueNext.needsOdometer}</p>
                  <OdometerForm carId={reminder.carId} readings={readings} />
                </>
              )}
              {data.prefs.calendarMode === 'oneoff' && <Calendar data={data} reminder={reminder} due={due} />}
            </li>
          )
        })}
      </ul>
    </>
  )
}

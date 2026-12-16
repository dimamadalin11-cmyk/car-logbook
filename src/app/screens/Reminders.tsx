import { useState } from 'react'
import type { Dataset, Reminder } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { Icon } from '../Icon.tsx'
import { formatDate, formatKm } from '../format.ts'
import { t } from '../i18n.ts'
import { ReminderForm } from './ReminderForm.tsx'

function describe({ rule }: Reminder): string {
  if (rule.kind === 'fixed') return t.reminders.on(formatDate(rule.dueDate))
  return t.reminders.every(rule.months, rule.km === null ? null : formatKm(rule.km), formatDate(rule.lastDoneDate))
}

export function Reminders({ data, onAddCar }: { data: Dataset; onAddCar: () => void }) {
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  if (editing) {
    return <ReminderForm data={data} reminder={data.reminders.find((r) => r.id === editing) ?? null} onDone={() => setEditing(null)} />
  }
  if (data.cars.length === 0) {
    return (
      <>
        <h1>{t.reminders.title}</h1>
        <p>{t.app.addCarFirst}</p>
        <button className="primary" onClick={onAddCar}>{t.app.addCar}</button>
      </>
    )
  }
  return (
    <>
      <h1>{t.reminders.title}</h1>
      {data.reminders.length === 0 && <p>{t.reminders.empty}</p>}
      <ul className="list" aria-label={t.reminders.title}>
        {data.reminders.map((r) => (
          <li key={r.id} className="entry">
            <p className="title"><Icon name={r.matches ?? 'bell'} /><strong>{r.title}</strong> <span className="meta">{data.cars.find((c) => c.id === r.carId)?.name}</span></p>
            <p className="meta">{describe(r)}</p>
            <div className="actions">
              <button onClick={() => setEditing(r.id)}>{t.reminders.edit}</button>
              <button className="danger" onClick={() => window.confirm(t.reminders.confirmDelete(r.title)) && void repo.deleteReminder(r.id)}>{t.reminders.delete}</button>
            </div>
          </li>
        ))}
      </ul>
      <button className="primary" onClick={() => setEditing('new')}>{t.reminders.add}</button>
    </>
  )
}

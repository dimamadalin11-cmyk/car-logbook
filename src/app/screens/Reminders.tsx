import { useState } from 'react'
import type { Dataset, Reminder } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { Icon } from '../Icon.tsx'
import { formatDate, formatKm } from '../format.ts'
import { ReminderForm } from './ReminderForm.tsx'

function describe({ rule }: Reminder): string {
  if (rule.kind === 'fixed') return `On ${formatDate(rule.dueDate)}`
  const every = [rule.months !== null && `${rule.months} months`, rule.km !== null && formatKm(rule.km)].filter(Boolean).join(' or ')
  return `Every ${every}, last done ${formatDate(rule.lastDoneDate)}`
}

export function Reminders({ data, onAddCar }: { data: Dataset; onAddCar: () => void }) {
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  if (editing) {
    return <ReminderForm data={data} reminder={data.reminders.find((r) => r.id === editing) ?? null} onDone={() => setEditing(null)} />
  }
  if (data.cars.length === 0) {
    return (
      <>
        <h1>Reminders</h1>
        <p>Add a car first.</p>
        <button className="primary" onClick={onAddCar}>Add car</button>
      </>
    )
  }
  return (
    <>
      <h1>Reminders</h1>
      {data.reminders.length === 0 && <p>No reminders yet.</p>}
      <ul className="list" aria-label="Reminders">
        {data.reminders.map((r) => (
          <li key={r.id} className="entry">
            <p className="title"><Icon name={r.matches ?? 'bell'} /><strong>{r.title}</strong> <span className="meta">{data.cars.find((c) => c.id === r.carId)?.name}</span></p>
            <p className="meta">{describe(r)}</p>
            <div className="actions">
              <button onClick={() => setEditing(r.id)}>Edit reminder</button>
              <button className="danger" onClick={() => window.confirm(`Delete the reminder "${r.title}"?`) && void repo.deleteReminder(r.id)}>Delete reminder</button>
            </div>
          </li>
        ))}
      </ul>
      <button className="primary" onClick={() => setEditing('new')}>Add reminder</button>
    </>
  )
}

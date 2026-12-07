import { useState } from 'react'
import { costTotals } from '../../shared/money.ts'
import type { Car, Dataset } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { Icon } from '../Icon.tsx'
import { ENTRY_TYPES, formatDate, formatKm, formatMoney } from '../format.ts'
import { CarForm, currentKm } from './Cars.tsx'

export function CarHistory({ data, car, onEdit, onBack }: { data: Dataset; car: Car; onEdit: (entryId: string) => void; onBack: () => void }) {
  const [editing, setEditing] = useState(false)
  if (editing) return <CarForm data={data} car={car} onDone={() => setEditing(false)} />

  const entries = data.entries.filter((e) => e.carId === car.id).sort((a, b) => b.date.localeCompare(a.date))
  const totals = Object.entries(costTotals(entries)).sort(([a], [b]) => b.localeCompare(a))
  const km = currentKm(data, car.id)
  const currency = data.prefs.currency

  async function removeCar() {
    if (!window.confirm(`Delete ${car.name} with all its entries and reminders?`)) return
    await repo.deleteCar(car.id)
    onBack()
  }

  return (
    <>
      <button className="link" onClick={onBack}>‹ All cars</button>
      <h1>{car.name}</h1>
      <p className="odometer">{km === null ? 'No odometer reading' : formatKm(km)}</p>
      <div className="actions">
        <button onClick={() => setEditing(true)}>Edit car</button>
        <button className="danger" onClick={removeCar}>Delete car</button>
      </div>
      {totals.length > 0 && (
        <ul className="totals" aria-label="Cost per year">
          {totals.map(([year, minor]) => <li key={year}><span>{year}</span><strong>{formatMoney(minor, currency)}</strong></li>)}
        </ul>
      )}
      <h2>History</h2>
      {entries.length === 0 && <p>No service entries yet. Use Add to record one.</p>}
      <ul className="list" aria-label="Service history">
        {entries.map((e) => (
          <li key={e.id} className="entry">
            <p className="title"><Icon name={e.type} /><strong>{ENTRY_TYPES[e.type]}</strong> <span className="meta">{formatDate(e.date)}</span></p>
            {e.description && <p>{e.description}</p>}
            <p className="meta">
              {[e.odometerKm !== null && formatKm(e.odometerKm), e.costMinor !== null && formatMoney(e.costMinor, currency), e.parts, e.workshop].filter(Boolean).join(' · ')}
            </p>
            {e.note && <p className="meta">{e.note}</p>}
            <div className="actions">
              <button onClick={() => onEdit(e.id)}>Edit entry</button>
              <button className="danger" onClick={() => window.confirm('Delete this entry?') && void repo.deleteEntry(e.id)}>Delete entry</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

import { useState } from 'react'
import { costTotals } from '../../shared/money.ts'
import type { Car, Dataset } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { Icon } from '../Icon.tsx'
import { t } from '../i18n.ts'
import { formatDate, formatKm, formatMoney } from '../format.ts'
import { CarForm, currentKm } from './Cars.tsx'

export function CarHistory({ data, car, onEdit, onBack }: { data: Dataset; car: Car; onEdit: (entryId: string) => void; onBack: () => void }) {
  const [editing, setEditing] = useState(false)
  if (editing) return <CarForm data={data} car={car} onDone={() => setEditing(false)} />

  const entries = data.entries.filter((e) => e.carId === car.id).sort((a, b) => b.date.localeCompare(a.date))
  const totals = Object.entries(costTotals(entries)).sort(([a], [b]) => b.localeCompare(a))
  const km = currentKm(data, car.id)
  const currency = data.prefs.currency

  async function removeCar() {
    if (!window.confirm(t.history.confirmDeleteCar(car.name))) return
    await repo.deleteCar(car.id)
    onBack()
  }

  return (
    <>
      <button className="link" onClick={onBack}>{t.history.all}</button>
      <h1>{car.name}</h1>
      <p className="odometer">{km === null ? t.common.noOdometer : formatKm(km)}</p>
      <div className="actions">
        <button onClick={() => setEditing(true)}>{t.cars.edit}</button>
        <button className="danger" onClick={removeCar}>{t.history.deleteCar}</button>
      </div>
      {totals.length > 0 && (
        <ul className="totals" aria-label={t.history.costPerYear}>
          {totals.map(([year, minor]) => <li key={year}><span>{year}</span><strong>{formatMoney(minor, currency)}</strong></li>)}
        </ul>
      )}
      <h2>{t.history.title}</h2>
      {entries.length === 0 && <p>{t.history.empty}</p>}
      <ul className="list" aria-label={t.history.list}>
        {entries.map((e) => (
          <li key={e.id} className="entry">
            <p className="title"><Icon name={e.type} /><strong>{t.entryTypes[e.type]}</strong> <span className="meta">{formatDate(e.date)}</span></p>
            {e.description && <p>{e.description}</p>}
            {e.validUntil && <p className="valid">{t.history.validUntil(formatDate(e.validUntil))}</p>}
            <p className="meta">
              {[e.odometerKm !== null && formatKm(e.odometerKm), e.costMinor !== null && formatMoney(e.costMinor, currency), e.workshop].filter(Boolean).join(' · ')}
            </p>
            {e.parts.map((p, i) => <p key={i} className="meta">{[p.name, p.oe && `OE ${p.oe}`].filter(Boolean).join(' · ')}</p>)}
            {e.note && <p className="meta">{e.note}</p>}
            <div className="actions">
              <button onClick={() => onEdit(e.id)}>{t.history.edit}</button>
              <button className="danger" onClick={() => window.confirm(t.history.confirmDelete) && void repo.deleteEntry(e.id)}>{t.history.delete}</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

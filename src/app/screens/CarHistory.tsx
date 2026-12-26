import { useState } from 'react'
import { costTotals } from '../../shared/money.ts'
import type { Car, Dataset } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { t } from '../i18n.ts'
import { formatDate, formatKm, formatMoney } from '../format.ts'
import { Plate, Road } from './CarArt.tsx'
import { CarForm, currentKm } from './Cars.tsx'
import { Fold } from './Fold.tsx'

export function CarHistory({ data, car, onEdit, onBack }: { data: Dataset; car: Car; onEdit: (entryId: string) => void; onBack: () => void }) {
  const [editing, setEditing] = useState(false)
  if (editing) return <CarForm data={data} car={car} onDone={() => setEditing(false)} />

  const entries = data.entries.filter((e) => e.carId === car.id).sort((a, b) => b.date.localeCompare(a.date))
  const totals = costTotals(entries)
  const km = currentKm(data, car.id)
  const currency = data.prefs.currency

  async function removeCar() {
    if (!window.confirm(t.history.confirmDeleteCar(car.name))) return
    await repo.deleteCar(car.id)
    onBack()
  }

  return (
    <>
      <div className="hero">
        <div className="hero-row">
          <button className="link" onClick={onBack}>{t.history.all}</button>
          <button className="link" onClick={() => setEditing(true)}>{t.cars.edit}</button>
        </div>
        <div className="hero-row">
          <h1>{car.name}</h1>
          <Plate text={car.plate} />
        </div>
        <p>{[car.year, km === null ? t.common.noOdometer : formatKm(km)].filter(Boolean).join(', ')}</p>
        <Road />
      </div>
      <h2 className="hidden">{t.history.title}</h2>
      {entries.length === 0 && <p>{t.history.empty}</p>}
      <ul className="list" aria-label={t.history.list}>
        {entries.map((e, i) => {
          const year = e.date.slice(0, 4)
          return (
            <li key={e.id}>
              {entries[i - 1]?.date.slice(0, 4) !== year && (
                <div className="year"><h3>{year}</h3>{totals[Number(year)] !== undefined && <span>{formatMoney(totals[Number(year)], currency)}</span>}</div>
              )}
              <Fold
                icon={e.type}
                title={e.description || t.entryTypes[e.type]}
                sub={<>
                  <small>{[formatDate(e.date), e.odometerKm !== null && formatKm(e.odometerKm)].filter(Boolean).join(' · ')}</small>
                  {e.validUntil && <small className="valid">{t.history.validUntil(formatDate(e.validUntil))}</small>}
                </>}
                side={e.costMinor === null ? null : formatMoney(e.costMinor, currency)}
              >
                <p>{[t.entryTypes[e.type], e.workshop].filter(Boolean).join(' · ')}</p>
                {e.parts.map((p, at) => <p key={at}>{[p.name, p.oe && `OE ${p.oe}`].filter(Boolean).join(' · ')}</p>)}
                {e.note && <p>{e.note}</p>}
                <div className="actions">
                  <button onClick={() => onEdit(e.id)}>{t.history.edit}</button>
                  <button className="danger" onClick={() => window.confirm(t.history.confirmDelete) && void repo.deleteEntry(e.id)}>{t.history.delete}</button>
                </div>
              </Fold>
            </li>
          )
        })}
      </ul>
      <button className="danger" onClick={removeCar}>{t.history.deleteCar}</button>
    </>
  )
}

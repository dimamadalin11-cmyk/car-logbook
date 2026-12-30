import { useEffect, useRef, useState } from 'react'
import { allTimeCost, costTotals } from '../../shared/money.ts'
import { entryMatches, sortEntries } from '../../shared/parts.ts'
import type { Car, Dataset, EntryType } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { t } from '../i18n.ts'
import { formatDate, formatKm, formatMoney } from '../format.ts'
import { Plate, Road } from './CarArt.tsx'
import { CarForm, currentKm } from './Cars.tsx'
import { Field } from './Field.tsx'
import { Fold } from './Fold.tsx'

export function CarHistory({ data, car, focusEntryId, onEdit, onBack }: { data: Dataset; car: Car; focusEntryId?: string | null; onEdit: (entryId: string) => void; onBack: () => void }) {
  const [editing, setEditing] = useState(false)
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<EntryType | 'all'>('all')
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (copyTimer.current) clearTimeout(copyTimer.current) }, [])
  if (editing) return <CarForm data={data} car={car} onDone={() => setEditing(false)} />

  const allEntries = data.entries.filter((e) => e.carId === car.id)
  const usedTypes = new Set(allEntries.map((e) => e.type))
  const filterTypes = (Object.keys(t.entryTypes) as EntryType[]).filter((type) => usedTypes.has(type))
  const entries = sortEntries(allEntries.filter((e) => (typeFilter === 'all' || e.type === typeFilter) && entryMatches(e, query)))
  const totals = costTotals(entries)
  const total = allTimeCost(entries)
  const km = currentKm(data, car.id)
  const currency = data.prefs.currency

  function copyVin() {
    if (!car.vin) return
    void navigator.clipboard?.writeText(car.vin).then(() => {
      setCopied(true)
      if (copyTimer.current) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 2000)
    }, () => {})
  }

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
      {(car.vin || car.notes) && (
        <section className="glovebox">
          {car.vin && (
            <div className="vin-row">
              <span><small>{t.history.vin}</small> <strong>{car.vin}</strong></span>
              <button type="button" className="copy-btn" onClick={copyVin}>{copied ? t.history.copied : t.history.copy}</button>
            </div>
          )}
          {car.notes && <p className="car-notes">{car.notes}</p>}
        </section>
      )}
      <h2 className="hidden">{t.history.title}</h2>
      {allEntries.length === 0 && <p>{t.history.empty}</p>}
      {allEntries.length > 0 && (
        <Field label={t.history.search}><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoCorrect="off" /></Field>
      )}
      {filterTypes.length >= 2 && (
        <div className="filter-bar">
          <button type="button" aria-pressed={typeFilter === 'all'} onClick={() => setTypeFilter('all')}>{t.history.allTypes}</button>
          {filterTypes.map((type) => (
            <button key={type} type="button" aria-pressed={typeFilter === type} onClick={() => setTypeFilter(type)}>{t.entryTypes[type]}</button>
          ))}
        </div>
      )}
      {total !== null && <p className="total-bar">{t.history.total(formatMoney(total, currency))}</p>}
      {allEntries.length > 0 && entries.length === 0 && <p>{t.history.noMatch}</p>}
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
                defaultOpen={e.id === focusEntryId}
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

import { useState, type FormEvent } from 'react'
import { findParts } from '../../shared/parts.ts'
import { conflictsWithHistory, latestReading } from '../../shared/mileage.ts'
import { CAR_COLOURS, type CarColour } from '../../shared/colours.ts'
import type { Car, Dataset } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { formatDate, formatKm, parseKm, today } from '../format.ts'
import { t } from '../i18n.ts'
import { colourOf, PAINT, paintStyle } from '../paint.ts'
import { CarArt, Plate, Road } from './CarArt.tsx'
import { Field } from './Field.tsx'

export const currentKm = (data: Dataset, carId: string) => latestReading(data.readings.filter((r) => r.carId === carId))?.km ?? null

export function CarForm({ data, car, onDone }: { data: Dataset; car: Car | null; onDone: () => void }) {
  const known = car ? currentKm(data, car.id) : null
  const [form, setForm] = useState({
    name: car?.name ?? '', plate: car?.plate ?? '', make: car?.make ?? '', model: car?.model ?? '',
    year: car?.year?.toString() ?? '', odometer: known?.toString() ?? '',
    vin: car?.vin ?? '', notes: car?.notes ?? '',
  })
  // A new car starts with the next colour in the list, so it differs from the last one.
  const [colour, setColour] = useState<CarColour>(car ? colourOf(car, data.cars) : CAR_COLOURS[data.cars.length % CAR_COLOURS.length]!)
  const [error, setError] = useState('')
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  async function submit(event: FormEvent) {
    event.preventDefault()
    const km = parseKm(form.odometer)
    const year = form.year.trim()
    if (!form.name.trim()) return setError(t.cars.nameRequired)
    if (year && !/^(19|20)\d\d$/.test(year)) return setError(t.cars.badYear)
    if (km === 'invalid') return setError(t.common.wholeKm)
    const id = car?.id ?? crypto.randomUUID()
    const newReading = km !== null && km !== known
    const history = data.readings.filter((r) => r.carId === id)
    if (newReading && conflictsWithHistory(history, today(), km) && !window.confirm(t.common.notFitEarlier(formatKm(km)))) return
    const vin = form.vin.trim()
    const notes = form.notes.trim()
    try {
      await repo.saveCar({
        id, name: form.name.trim(), plate: form.plate.trim(), make: form.make.trim(), model: form.model.trim(),
        year: year ? Number(year) : null, colour,
        ...(vin ? { vin } : {}), ...(notes ? { notes } : {}),
      })
      if (newReading) await repo.saveTodayReading({ id: crypto.randomUUID(), carId: id, date: today(), km, entryId: null })
      onDone()
    } catch {
      setError(t.cars.failed)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1>{car ? t.cars.edit : t.cars.new}</h1>
      <fieldset className="colours">
        <legend>{t.cars.colour}</legend>
        <div className="hero preview" style={paintStyle(colour)}><Road /></div>
        <div className="swatches">
          {CAR_COLOURS.map((c) => (
            <label key={c}>
              <input type="radio" name="colour" checked={c === colour} onChange={() => setColour(c)} />
              <i style={{ background: PAINT[c].body }} />
              {t.cars.colours[c]}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={t.cars.name}><input value={form.name} onChange={set('name')} /></Field>
      <Field label={t.cars.plate}><input value={form.plate} onChange={set('plate')} autoCapitalize="characters" /></Field>
      <Field label={t.cars.make}><input value={form.make} onChange={set('make')} /></Field>
      <Field label={t.cars.model}><input value={form.model} onChange={set('model')} /></Field>
      <Field label={t.cars.year}><input value={form.year} onChange={set('year')} inputMode="numeric" /></Field>
      <Field label={t.cars.currentKm}><input value={form.odometer} onChange={set('odometer')} inputMode="numeric" /></Field>
      <Field label={t.cars.vin}><input value={form.vin} onChange={set('vin')} autoCapitalize="characters" autoCorrect="off" /></Field>
      <Field label={t.cars.notes}><textarea value={form.notes} onChange={set('notes')} rows={3} /></Field>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary">{t.cars.save}</button>
        <button type="button" onClick={onDone}>{t.common.cancel}</button>
      </div>
    </form>
  )
}

export function Cars({ data, adding, onAdding, onOpen }: { data: Dataset; adding: boolean; onAdding: (v: boolean) => void; onOpen: (carId: string, entryId?: string) => void }) {
  const [query, setQuery] = useState('')
  const matches = findParts(data, query)
  if (adding) return <CarForm data={data} car={null} onDone={() => onAdding(false)} />
  return (
    <>
      <h1>{t.cars.title}</h1>
      {data.cars.length === 0 && <p>{t.cars.empty}</p>}
      {data.entries.some((e) => e.parts.length > 0) && <Field label={t.cars.search}><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoCorrect="off" /></Field>}
      {query.trim() ? (
        <>
          {matches.length === 0 && <p>{t.cars.noMatch}</p>}
          <ul className="list" aria-label={t.cars.matches}>
            {matches.map(({ car, entry, part }, i) => (
              <li key={i}>
                <button className="row" onClick={() => onOpen(car.id, entry.id)}>
                  <span>
                    <strong>{[part.name, part.oe && `OE ${part.oe}`].filter(Boolean).join(' · ')}</strong>
                    <small>{[car.name, formatDate(entry.date), entry.odometerKm !== null && formatKm(entry.odometerKm)].filter(Boolean).join(' · ')}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
      <ul className="list">
        {data.cars.map((car) => {
          const km = currentKm(data, car.id)
          return (
            <li key={car.id}>
              <button className="garage" style={paintStyle(colourOf(car, data.cars))} onClick={() => onOpen(car.id)}>
                <span>
                  <strong>{car.name}</strong>
                  <small>{[car.make, car.model, car.year].filter(Boolean).join(' ')}</small>
                  <span className="odometer">{km === null ? t.cars.noReading : formatKm(km)}</span>
                </span>
                <span><Plate text={car.plate} /><CarArt /></span>
              </button>
            </li>
          )
        })}
      </ul>
      )}
      <button className="primary" onClick={() => onAdding(true)}>{t.app.addCar}</button>
    </>
  )
}

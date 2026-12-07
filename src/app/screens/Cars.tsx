import { useState, type FormEvent } from 'react'
import { conflictsWithHistory, latestReading } from '../../shared/mileage.ts'
import type { Car, Dataset } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { Icon } from '../Icon.tsx'
import { formatKm, parseKm, today } from '../format.ts'
import { Field } from './Field.tsx'

export const currentKm = (data: Dataset, carId: string) => latestReading(data.readings.filter((r) => r.carId === carId))?.km ?? null

export function CarForm({ data, car, onDone }: { data: Dataset; car: Car | null; onDone: () => void }) {
  const known = car ? currentKm(data, car.id) : null
  const [form, setForm] = useState({
    name: car?.name ?? '', plate: car?.plate ?? '', make: car?.make ?? '', model: car?.model ?? '',
    year: car?.year?.toString() ?? '', odometer: known?.toString() ?? '',
  })
  const [error, setError] = useState('')
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  async function submit(event: FormEvent) {
    event.preventDefault()
    const km = parseKm(form.odometer)
    const year = form.year.trim()
    if (!form.name.trim()) return setError('Enter a name for the car.')
    if (year && !/^(19|20)\d\d$/.test(year)) return setError('Enter the year as four digits.')
    if (km === 'invalid') return setError('Enter the odometer as whole kilometres.')
    const id = car?.id ?? crypto.randomUUID()
    const newReading = km !== null && km !== known
    const history = data.readings.filter((r) => r.carId === id)
    if (newReading && conflictsWithHistory(history, today(), km) && !window.confirm(`${formatKm(km)} does not fit your earlier readings. Save it anyway?`)) return
    try {
      await repo.saveCar({ id, name: form.name.trim(), plate: form.plate.trim(), make: form.make.trim(), model: form.model.trim(), year: year ? Number(year) : null })
      if (newReading) await repo.saveReading({ id: crypto.randomUUID(), carId: id, date: today(), km, entryId: null })
      onDone()
    } catch {
      setError('The car could not be saved. Try again.')
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1>{car ? 'Edit car' : 'New car'}</h1>
      <Field label="Name"><input value={form.name} onChange={set('name')} /></Field>
      <Field label="Plate"><input value={form.plate} onChange={set('plate')} autoCapitalize="characters" /></Field>
      <Field label="Make"><input value={form.make} onChange={set('make')} /></Field>
      <Field label="Model"><input value={form.model} onChange={set('model')} /></Field>
      <Field label="Year"><input value={form.year} onChange={set('year')} inputMode="numeric" /></Field>
      <Field label="Current odometer (km)"><input value={form.odometer} onChange={set('odometer')} inputMode="numeric" /></Field>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary">Save car</button>
        <button type="button" onClick={onDone}>Cancel</button>
      </div>
    </form>
  )
}

export function Cars({ data, adding, onAdding, onOpen }: { data: Dataset; adding: boolean; onAdding: (v: boolean) => void; onOpen: (carId: string) => void }) {
  if (adding) return <CarForm data={data} car={null} onDone={() => onAdding(false)} />
  return (
    <>
      <h1>Cars</h1>
      {data.cars.length === 0 && <p>No cars yet. Add one to start your logbook.</p>}
      <ul className="list">
        {data.cars.map((car) => {
          const km = currentKm(data, car.id)
          return (
            <li key={car.id}>
              <button className="row" onClick={() => onOpen(car.id)}>
                <span className="title"><Icon name="car" /><span><strong>{car.name}</strong><small>{[car.plate, car.make, car.model, car.year].filter(Boolean).join(' · ')}</small></span></span>
                <span className="odometer">{km === null ? 'no reading' : formatKm(km)}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <button className="primary" onClick={() => onAdding(true)}>Add car</button>
    </>
  )
}

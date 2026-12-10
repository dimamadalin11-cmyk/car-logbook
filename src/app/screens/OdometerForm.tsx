import { useState, type FormEvent } from 'react'
import { conflictsWithHistory, latestReading } from '../../shared/mileage.ts'
import type { Reading } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { formatDate, formatKm, parseKm, today } from '../format.ts'
import { Field } from './Field.tsx'

export function OdometerForm({ carId, readings, onSaved }: { carId: string; readings: Reading[]; onSaved?: () => void }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const last = latestReading(readings)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const km = parseKm(text)
    if (km === null || km === 'invalid') return setError('Enter the odometer as whole kilometres.')
    if (conflictsWithHistory(readings, today(), km) && !window.confirm(`${formatKm(km)} does not fit your earlier readings. Save it anyway?`)) return
    try {
      await repo.saveTodayReading({ id: crypto.randomUUID(), carId, date: today(), km, entryId: null })
      setText('')
      setError('')
      onSaved?.()
    } catch {
      setError('The reading could not be saved. Try again.')
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      {last && <p className="meta">Last reading {formatKm(last.km)} on {formatDate(last.date)}</p>}
      <Field label="Odometer now (km)"><input value={text} onChange={(e) => setText(e.target.value)} inputMode="numeric" /></Field>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="submit">Save reading</button>
    </form>
  )
}

import { useState, type FormEvent } from 'react'
import { conflictsWithHistory, latestReading } from '../../shared/mileage.ts'
import type { Reading } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { formatDate, formatKm, parseKm, today } from '../format.ts'
import { t } from '../i18n.ts'
import { Field } from './Field.tsx'

export function OdometerForm({ carId, readings, onSaved }: { carId: string; readings: Reading[]; onSaved?: () => void }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const last = latestReading(readings)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const km = parseKm(text)
    if (km === null || km === 'invalid') return setError(t.common.wholeKm)
    if (conflictsWithHistory(readings, today(), km) && !window.confirm(t.common.notFitEarlier(formatKm(km)))) return
    try {
      await repo.saveTodayReading({ id: crypto.randomUUID(), carId, date: today(), km, entryId: null })
      setText('')
      setError('')
      onSaved?.()
    } catch {
      setError(t.odometer.failed)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      {last && <p className="meta">{t.odometer.last(formatKm(last.km), formatDate(last.date))}</p>}
      <Field label={t.odometer.now}><input value={text} onChange={(e) => setText(e.target.value)} inputMode="numeric" /></Field>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="submit">{t.odometer.save}</button>
    </form>
  )
}

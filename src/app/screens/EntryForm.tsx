import { useState, type FormEvent } from 'react'
import { conflictsWithHistory } from '../../shared/mileage.ts'
import { parseCost } from '../../shared/money.ts'
import type { Dataset, EntryType, Reminder, ServiceEntry } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { currencyName, ENTRY_TYPES, formatCostInput, formatKm, parseKm, today } from '../format.ts'
import { Field } from './Field.tsx'

/** `from` is the reminder being marked done; it fills in a new entry. */
export function EntryForm({ data, entry, carId, from, onSaved }: { data: Dataset; entry: ServiceEntry | null; carId: string; from?: Reminder; onSaved: (e: ServiceEntry) => void }) {
  const [form, setForm] = useState({
    carId: entry?.carId ?? from?.carId ?? carId, date: entry?.date ?? today(), type: entry?.type ?? (from ? (from.matches ?? 'other') : ('oil_change' as EntryType)),
    odometer: entry?.odometerKm?.toString() ?? '', description: entry?.description ?? from?.title ?? '', parts: entry?.parts ?? '',
    cost: entry?.costMinor == null ? '' : formatCostInput(entry.costMinor), workshop: entry?.workshop ?? '', note: entry?.note ?? '',
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  async function submit(event: FormEvent) {
    event.preventDefault()
    const km = parseKm(form.odometer)
    const cost = parseCost(form.cost)
    if (!form.date) return setError('Choose a date.')
    if (km === 'invalid') return setError('Enter the odometer as whole kilometres.')
    if (cost === 'invalid') return setError('Enter the cost as a number, for example 250,50.')
    if (km === null && from?.carId === form.carId && from.rule.kind === 'interval' && from.rule.km) return setError('Enter the odometer, this reminder counts km.')
    const id = entry?.id ?? crypto.randomUUID()
    const others = data.readings.filter((r) => r.carId === form.carId && r.entryId !== id)
    if (km !== null && conflictsWithHistory(others, form.date, km) && !window.confirm(`${formatKm(km)} does not fit your other readings. Save it anyway?`)) return
    const saved: ServiceEntry = {
      id, carId: form.carId, date: form.date, type: form.type, odometerKm: km, costMinor: cost,
      description: form.description.trim(), parts: form.parts.trim(), workshop: form.workshop.trim(), note: form.note.trim(),
    }
    setSaving(true)
    try {
      await repo.saveEntry(saved)
      onSaved(saved)
    } catch {
      setSaving(false)
      setError('The entry could not be saved. Try again.')
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1>{entry ? 'Edit entry' : 'New entry'}</h1>
      <Field label="Car">
        <select value={form.carId} onChange={set('carId')}>{data.cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </Field>
      <Field label="Type">
        <select value={form.type} onChange={set('type')}>{Object.entries(ENTRY_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      </Field>
      <Field label="Date"><input type="date" value={form.date} onChange={set('date')} /></Field>
      <Field label="Odometer (km)"><input value={form.odometer} onChange={set('odometer')} inputMode="numeric" /></Field>
      <Field label="Description"><input value={form.description} onChange={set('description')} /></Field>
      <Field label="Parts"><input value={form.parts} onChange={set('parts')} /></Field>
      <Field label={`Cost (${currencyName(data.prefs.currency)})`}><input value={form.cost} onChange={set('cost')} inputMode="decimal" /></Field>
      <Field label="Workshop"><input value={form.workshop} onChange={set('workshop')} /></Field>
      <Field label="Note"><textarea value={form.note} onChange={set('note')} rows={3} /></Field>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="actions"><button type="submit" className="primary" disabled={saving}>Save entry</button></div>
    </form>
  )
}

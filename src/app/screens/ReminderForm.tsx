import { useState, type FormEvent } from 'react'
import type { Dataset, EntryType, Reminder, Rule } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { ENTRY_TYPES, parseKm, today } from '../format.ts'
import { Field } from './Field.tsx'

const PRESETS = [
  { title: 'Oil change', matches: 'oil_change', kind: 'interval' },
  { title: 'Insurance', matches: 'insurance', kind: 'fixed' },
  { title: 'Inspection', matches: 'inspection', kind: 'fixed' },
] as const

export function ReminderForm({ data, reminder, onDone }: { data: Dataset; reminder: Reminder | null; onDone: () => void }) {
  const rule = reminder?.rule
  const interval = rule?.kind === 'interval' ? rule : null
  const [form, setForm] = useState({
    carId: reminder?.carId ?? data.cars[0]?.id ?? '', title: reminder?.title ?? '', matches: reminder?.matches ?? '',
    kind: rule?.kind ?? ('fixed' as Rule['kind']), dueDate: rule?.kind === 'fixed' ? rule.dueDate : '',
    months: interval?.months?.toString() ?? '', km: interval?.km?.toString() ?? '',
    lastDoneDate: interval?.lastDoneDate ?? today(), lastDoneKm: interval?.lastDoneKm?.toString() ?? '',
  })
  const [error, setError] = useState('')
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  /** The rule as typed, or the reason it cannot be saved. */
  function readRule(): Rule | string {
    if (form.kind === 'fixed') return form.dueDate ? { kind: 'fixed', dueDate: form.dueDate } : 'Choose the due date.'
    const months = form.months.trim()
    const km = parseKm(form.km)
    const lastDoneKm = parseKm(form.lastDoneKm)
    if (months && !/^[1-9]\d{0,2}$/.test(months)) return 'Enter the months as a whole number.'
    if (km === 'invalid' || km === 0) return 'Enter the km interval as whole kilometres.'
    if (!months && km === null) return 'Enter an interval in months, km, or both.'
    if (!form.lastDoneDate) return 'Choose when it was last done.'
    if (lastDoneKm === 'invalid') return 'Enter the odometer as whole kilometres.'
    if (km !== null && lastDoneKm === null) return 'Enter the odometer when it was last done.'
    return { kind: 'interval', months: months ? Number(months) : null, km, lastDoneDate: form.lastDoneDate, lastDoneKm }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!form.title.trim()) return setError('Enter a title.')
    const next = readRule()
    if (typeof next === 'string') return setError(next)
    try {
      await repo.saveReminder({
        id: reminder?.id ?? crypto.randomUUID(), carId: form.carId, title: form.title.trim(),
        matches: (form.matches || null) as EntryType | null, rule: next, exportedDue: reminder?.exportedDue ?? null,
      })
      onDone()
    } catch {
      setError('The reminder could not be saved. Try again.')
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1>{reminder ? 'Edit reminder' : 'New reminder'}</h1>
      {!reminder && (
        <div className="actions">
          {PRESETS.map((p) => <button key={p.title} type="button" onClick={() => setForm({ ...form, ...p })}>{p.title}</button>)}
        </div>
      )}
      <Field label="Car">
        <select value={form.carId} onChange={set('carId')}>{data.cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </Field>
      <Field label="Title"><input value={form.title} onChange={set('title')} /></Field>
      <Field label="Repeats">
        <select value={form.kind} onChange={set('kind')}>
          <option value="fixed">On a fixed date</option>
          <option value="interval">Every so many months or km</option>
        </select>
      </Field>
      {form.kind === 'fixed' ? (
        <Field label="Due date"><input type="date" value={form.dueDate} onChange={set('dueDate')} /></Field>
      ) : (
        <>
          <Field label="Every (months)"><input value={form.months} onChange={set('months')} inputMode="numeric" /></Field>
          <Field label="Every (km)"><input value={form.km} onChange={set('km')} inputMode="numeric" /></Field>
          <Field label="Last done on"><input type="date" value={form.lastDoneDate} onChange={set('lastDoneDate')} /></Field>
          <Field label="Last done at (km)"><input value={form.lastDoneKm} onChange={set('lastDoneKm')} inputMode="numeric" /></Field>
        </>
      )}
      <Field label="Matching entry type">
        <select value={form.matches} onChange={set('matches')}>
          <option value="">None</option>
          {Object.entries(ENTRY_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Field>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary">Save reminder</button>
        <button type="button" onClick={onDone}>Cancel</button>
      </div>
    </form>
  )
}

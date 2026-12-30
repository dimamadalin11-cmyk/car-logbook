import { useState, type FormEvent } from 'react'
import type { Dataset, EntryType, Reminder, Rule } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { t } from '../i18n.ts'
import { parseKm, today } from '../format.ts'
import { currentKm } from './Cars.tsx'
import { Field } from './Field.tsx'

const PRESETS = [
  { matches: 'oil_change', kind: 'interval' },
  { matches: 'insurance', kind: 'fixed' },
  { matches: 'vignette', kind: 'fixed' },
  { matches: 'inspection', kind: 'fixed' },
] as const

export function ReminderForm({ data, reminder, onDone }: { data: Dataset; reminder: Reminder | null; onDone: () => void }) {
  const rule = reminder?.rule
  const interval = rule?.kind === 'interval' ? rule : null
  const initialCarId = reminder?.carId ?? data.cars[0]?.id ?? ''
  const [form, setForm] = useState({
    carId: initialCarId, title: reminder?.title ?? '', matches: reminder?.matches ?? '',
    kind: rule?.kind ?? ('fixed' as Rule['kind']), dueDate: rule?.kind === 'fixed' ? rule.dueDate : '',
    months: interval?.months?.toString() ?? '', km: interval?.km?.toString() ?? '',
    lastDoneDate: interval?.lastDoneDate ?? today(),
    lastDoneKm: reminder ? (interval?.lastDoneKm?.toString() ?? '') : (currentKm(data, initialCarId)?.toString() ?? ''),
  })
  const [editedLastKm, setEditedLastKm] = useState(Boolean(reminder))
  const [error, setError] = useState('')
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  /** The rule as typed, or the reason it cannot be saved. */
  function readRule(): Rule | string {
    if (form.kind === 'fixed') return form.dueDate ? { kind: 'fixed', dueDate: form.dueDate } : t.reminderForm.chooseDue
    const months = form.months.trim()
    const km = parseKm(form.km)
    const lastDoneKm = parseKm(form.lastDoneKm)
    if (months && !/^[1-9]\d{0,2}$/.test(months)) return t.reminderForm.badMonths
    if (km === 'invalid' || km === 0) return t.reminderForm.badKm
    if (!months && km === null) return t.reminderForm.noInterval
    if (!form.lastDoneDate) return t.reminderForm.chooseLast
    if (lastDoneKm === 'invalid') return t.common.wholeKm
    if (km !== null && lastDoneKm === null) return t.reminderForm.kmThen
    return { kind: 'interval', months: months ? Number(months) : null, km, lastDoneDate: form.lastDoneDate, lastDoneKm }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!form.title.trim()) return setError(t.reminderForm.noTitle)
    const next = readRule()
    if (typeof next === 'string') return setError(next)
    try {
      await repo.saveReminder({
        id: reminder?.id ?? crypto.randomUUID(), carId: form.carId, title: form.title.trim(),
        matches: (form.matches || null) as EntryType | null, rule: next, exportedDue: reminder?.exportedDue ?? null,
      })
      onDone()
    } catch {
      setError(t.reminderForm.failed)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1>{reminder ? t.reminderForm.editTitle : t.reminderForm.newTitle}</h1>
      {!reminder && (
        <div className="actions">
          {PRESETS.map((p) => <button key={p.matches} type="button" onClick={() => setForm({ ...form, ...p, title: t.entryTypes[p.matches] })}>{t.entryTypes[p.matches]}</button>)}
        </div>
      )}
      <Field label={t.common.car}>
        <select value={form.carId} onChange={(e) => {
          const nextCarId = e.target.value
          setForm({ ...form, carId: nextCarId, ...(editedLastKm ? {} : { lastDoneKm: currentKm(data, nextCarId)?.toString() ?? '' }) })
        }}>{data.cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </Field>
      <Field label={t.reminderForm.title}><input value={form.title} onChange={set('title')} /></Field>
      <Field label={t.reminderForm.repeats}>
        <select value={form.kind} onChange={set('kind')}>
          <option value="fixed">{t.reminderForm.fixed}</option>
          <option value="interval">{t.reminderForm.interval}</option>
        </select>
      </Field>
      {form.kind === 'fixed' ? (
        <Field label={t.reminderForm.dueDate}><input type="date" value={form.dueDate} onChange={set('dueDate')} /></Field>
      ) : (
        <>
          <Field label={t.reminderForm.everyMonths}><input value={form.months} onChange={set('months')} inputMode="numeric" /></Field>
          <Field label={t.reminderForm.everyKm}><input value={form.km} onChange={set('km')} inputMode="numeric" /></Field>
          <Field label={t.reminderForm.lastDoneOn}><input type="date" value={form.lastDoneDate} onChange={set('lastDoneDate')} /></Field>
          <Field label={t.reminderForm.lastDoneAt}><input value={form.lastDoneKm} onChange={(e) => { setEditedLastKm(true); set('lastDoneKm')(e) }} inputMode="numeric" /></Field>
        </>
      )}
      <Field label={t.reminderForm.matches}>
        <select value={form.matches} onChange={set('matches')}>
          <option value="">{t.reminderForm.none}</option>
          {Object.entries(t.entryTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Field>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary">{t.reminderForm.save}</button>
        <button type="button" onClick={onDone}>{t.common.cancel}</button>
      </div>
    </form>
  )
}

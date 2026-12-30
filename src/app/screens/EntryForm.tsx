import { useState, type FormEvent } from 'react'
import { addDays, addMonths } from '../../shared/dates.ts'
import { conflictsWithHistory, latestReading } from '../../shared/mileage.ts'
import { parseCost } from '../../shared/money.ts'
import { isCover, type Dataset, type EntryType, type Reminder, type ServiceEntry } from '../../shared/types.ts'
import { repo } from '../db/repo.ts'
import { t } from '../i18n.ts'
import { currencyName, formatCostInput, formatDate, formatKm, parseKm, today } from '../format.ts'
import { Field } from './Field.tsx'

/** `from` is the reminder being marked done; it fills in a new entry. */
export function EntryForm({ data, entry, carId, from, onSaved, onCancel }: { data: Dataset; entry: ServiceEntry | null; carId: string; from?: Reminder; onSaved: (e: ServiceEntry) => void; onCancel: () => void }) {
  const [form, setForm] = useState({
    carId: entry?.carId ?? from?.carId ?? carId, date: entry?.date ?? today(), type: entry?.type ?? (from ? (from.matches ?? 'other') : ('oil_change' as EntryType)),
    odometer: entry?.odometerKm?.toString() ?? '', description: entry?.description ?? from?.title ?? '',
    cost: entry?.costMinor == null ? '' : formatCostInput(entry.costMinor), workshop: entry?.workshop ?? '', note: entry?.note ?? '', validUntil: entry?.validUntil ?? '',
  })
  const [parts, setParts] = useState(entry?.parts ?? [])
  const setPart = (at: number, key: 'name' | 'oe', value: string) => setParts(parts.map((p, i) => (i === at ? { ...p, [key]: value } : p)))
  const hasWork = () => form.workshop.trim() !== '' || parts.some((p) => p.name.trim() || p.oe.trim())
  // Decided when the type is chosen, so clearing a box does not make it vanish while typing.
  const [keepWork, setKeepWork] = useState(hasWork)
  const cover = isCover(form.type)
  const showWork = !cover || keepWork
  const last = latestReading(data.readings.filter((r) => r.carId === form.carId))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  async function submit(event: FormEvent) {
    event.preventDefault()
    const km = parseKm(form.odometer)
    const cost = parseCost(form.cost)
    if (!form.date) return setError(t.entry.chooseDate)
    if (cover && form.validUntil && form.validUntil < form.date) return setError(t.entry.endsEarly)
    if (km === 'invalid') return setError(t.common.wholeKm)
    if (cost === 'invalid') return setError(t.entry.badCost)
    if (km === null && from?.carId === form.carId && from.rule.kind === 'interval' && from.rule.km) return setError(t.entry.needsKm)
    const id = entry?.id ?? crypto.randomUUID()
    const others = data.readings.filter((r) => r.carId === form.carId && r.entryId !== id)
    if (km !== null && conflictsWithHistory(others, form.date, km) && !window.confirm(t.common.notFitOther(formatKm(km)))) return
    const saved: ServiceEntry = {
      id, carId: form.carId, date: form.date, type: form.type, odometerKm: km, costMinor: cost,
      description: form.description.trim(), parts: parts.map((p) => ({ name: p.name.trim(), oe: p.oe.trim() })).filter((p) => p.name || p.oe), workshop: form.workshop.trim(), note: form.note.trim(),
      ...(cover && { validUntil: form.validUntil || null }),
    }
    setSaving(true)
    try {
      await repo.saveEntry(saved)
      onSaved(saved)
    } catch {
      setSaving(false)
      setError(t.entry.failed)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1>{entry ? t.entry.editTitle : t.app.newEntry}</h1>
      <Field label={t.common.car}>
        <select value={form.carId} onChange={set('carId')}>{data.cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </Field>
      <Field label={t.entry.type}>
        <select value={form.type} onChange={(e) => { setKeepWork(hasWork()); set('type')(e) }}>{Object.entries(t.entryTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      </Field>
      <Field label={t.entry.date}><input type="date" value={form.date} onChange={set('date')} /></Field>
      {cover && (
        <>
          <Field label={t.entry.validUntil}><input type="date" value={form.validUntil} onChange={set('validUntil')} /></Field>
          <div className="chips">
            <button type="button" onClick={() => setForm({ ...form, validUntil: addDays(form.date || today(), 30) })}>{t.entry.plus30d}</button>
            <button type="button" onClick={() => setForm({ ...form, validUntil: addMonths(form.date || today(), 6) })}>{t.entry.plus6m}</button>
            <button type="button" onClick={() => setForm({ ...form, validUntil: addMonths(form.date || today(), 12) })}>{t.entry.plus1y}</button>
          </div>
        </>
      )}
      <Field label={t.entry.odometer}><input value={form.odometer} onChange={set('odometer')} inputMode="numeric" /></Field>
      {last && <p className="meta hint">{t.entry.lastOdometer(formatKm(last.km), formatDate(last.date))}</p>}
      <Field label={t.entry.description}><input value={form.description} onChange={set('description')} /></Field>
      {showWork && <fieldset className="parts">
        <legend>{t.entry.parts}</legend>
        {parts.map((p, i) => (
          <div key={i} className="part">
            <Field label={t.entry.partName}><input value={p.name} onChange={(e) => setPart(i, 'name', e.target.value)} /></Field>
            <Field label={t.entry.oe}><input value={p.oe} onChange={(e) => setPart(i, 'oe', e.target.value)} autoCapitalize="characters" autoCorrect="off" /></Field>
            <button type="button" className="danger" onClick={() => setParts(parts.filter((_, at) => at !== i))}>{t.entry.removePart}</button>
          </div>
        ))}
        <button type="button" onClick={() => setParts([...parts, { name: '', oe: '' }])}>{t.entry.addPart}</button>
      </fieldset>}
      <Field label={t.entry.cost(currencyName(data.prefs.currency))}><input value={form.cost} onChange={set('cost')} inputMode="decimal" /></Field>
      {showWork && <Field label={t.entry.workshop}><input value={form.workshop} onChange={set('workshop')} /></Field>}
      <Field label={t.entry.note}><textarea value={form.note} onChange={set('note')} rows={3} /></Field>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary" disabled={saving}>{t.entry.save}</button>
        <button type="button" onClick={onCancel}>{t.common.cancel}</button>
      </div>
    </form>
  )
}

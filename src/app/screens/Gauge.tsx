import { useState } from 'react'
import { computeDue } from '../../shared/due.ts'
import { latestReading } from '../../shared/mileage.ts'
import type { Dataset } from '../../shared/types.ts'
import { formatKm, formatNumber, today } from '../format.ts'
import { t } from '../i18n.ts'
import { kmGauge, reminderProgress } from '../progress.ts'
import { OdometerForm } from './OdometerForm.tsx'

const ARC = 'M16 100a84 84 0 0 1 168 0'
const STROKE = { red: 'var(--danger)', amber: 'var(--amber)', teal: 'var(--accent)' }

/** One car's odometer, with an arc for its nearest km-based service. */
export function Gauge({ data }: { data: Dataset }) {
  const [picked, setPicked] = useState<string | null>(null)
  const [updating, setUpdating] = useState(false)
  const car = data.cars.find((c) => c.id === picked) ?? data.cars[0]
  if (!car) return null
  const readings = data.readings.filter((r) => r.carId === car.id)
  const km = latestReading(readings)?.km ?? null
  const service = kmGauge(data.reminders.filter((r) => r.carId === car.id), readings)
  // Months and the estimated date count too, so the gauge says what the reminder's card says.
  const status = service && computeDue(service.reminder, readings, today()).status
  const late = status === 'overdue' || status === 'due_now'
  const tone = (service && reminderProgress(service.reminder, readings, today())?.tone) || 'teal'
  const share = late ? 1 : (service?.share ?? 0)

  return (
    <section className="gauge" aria-label={t.gauge.label}>
      {data.cars.length > 1 && (
        <div className="cars">
          {data.cars.map((c) => <button key={c.id} aria-pressed={c.id === car.id} onClick={() => { setPicked(c.id); setUpdating(false) }}>{c.name}</button>)}
        </div>
      )}
      <div className="dial">
        <svg viewBox="0 0 200 112" fill="none" strokeWidth="12" strokeLinecap="round" aria-hidden="true">
          <path d={ARC} stroke="var(--line)" />
          {share > 0 && <path d={ARC} data-tone={tone} stroke={STROKE[tone]} pathLength={100} strokeDasharray={`${share * 100} 100`} />}
        </svg>
        <p>
          {km === null ? <span>{t.common.noOdometer}</span> : <><strong className="odometer">{formatNumber(km)}</strong><span>km</span></>}
        </p>
      </div>
      <p className="meta">{car.name}</p>
      {service && <p>{service.reminder.title}: {status === 'overdue' ? t.gauge.overdue : late ? t.gauge.dueNow : t.gauge.left(formatKm(service.kmLeft))}</p>}
      <div className="actions"><button aria-expanded={updating} onClick={() => setUpdating(!updating)}>{t.gauge.update}</button></div>
      {updating && <OdometerForm key={car.id} carId={car.id} readings={readings} onSaved={() => setUpdating(false)} />}
    </section>
  )
}

import { useState } from 'react'
import { computeDue } from '../../shared/due.ts'
import { latestReading } from '../../shared/mileage.ts'
import type { Car, Dataset } from '../../shared/types.ts'
import { formatKm, formatNumber, today } from '../format.ts'
import { t } from '../i18n.ts'
import { kmGauge, reminderProgress } from '../progress.ts'
import { Road } from './CarArt.tsx'
import { OdometerForm } from './OdometerForm.tsx'

/** One car's odometer on its colour, with a bar for its nearest km-based service. */
export function Gauge({ data, car, onPick }: { data: Dataset; car: Car; onPick: (carId: string) => void }) {
  const [updating, setUpdating] = useState(false)
  const readings = data.readings.filter((r) => r.carId === car.id)
  const km = latestReading(readings)?.km ?? null
  const service = kmGauge(data.reminders.filter((r) => r.carId === car.id), readings)
  // Months and the estimated date count too, so this says what the reminder's card says.
  const status = service && computeDue(service.reminder, readings, today()).status
  const late = status === 'overdue' || status === 'due_now'
  const tone = (service && reminderProgress(service.reminder, readings, today())?.tone) || 'teal'
  const share = late ? 1 : (service?.share ?? 0)

  return (
    <section aria-label={t.gauge.label}>
      <div className="hero">
        {data.cars.length > 1 ? (
          <div className="cars">
            {data.cars.map((c) => <button key={c.id} aria-pressed={c.id === car.id} onClick={() => { onPick(c.id); setUpdating(false) }}>{c.name}</button>)}
          </div>
        ) : <p className="cars one">{car.name}</p>}
        <div className="hero-row">
          <p>{km === null ? t.common.noOdometer : <><strong className="odometer">{formatNumber(km)}</strong> km</>}</p>
          <button aria-expanded={updating} onClick={() => setUpdating(!updating)}>{t.gauge.update}</button>
        </div>
        <Road />
      </div>
      {updating && <OdometerForm key={car.id} carId={car.id} readings={readings} onSaved={() => setUpdating(false)} />}
      {service && (
        <div className="service">
          <p><span>{service.reminder.title}</span> <span>{status === 'overdue' ? t.gauge.overdue : late ? t.gauge.dueNow : t.gauge.left(formatKm(service.kmLeft))}</span></p>
          {/* The words above say the same, so the bar is hidden from screen readers. */}
          <div className={`bar ${tone}`} data-tone={tone} aria-hidden="true"><i style={{ width: `${share * 100}%` }} /></div>
        </div>
      )}
    </section>
  )
}

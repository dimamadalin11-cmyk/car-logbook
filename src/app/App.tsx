import Dexie from 'dexie'
import { useEffect, useState } from 'react'

// Temporary probe screen for the iPhone checks; replaced by the real app in Task 9.
const db = new Dexie('probe')
db.version(1).stores({ kv: 'key' })
const kv = db.table<{ key: string; value: string }, string>('kv')

function downloadLocalEvent() {
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10).replaceAll('-', '')
  const text = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//car-logbook//probe//EN', 'BEGIN:VEVENT',
    'UID:probe-local@car-logbook', `DTSTAMP:${day(0)}T000000Z`,
    `DTSTART;VALUE=DATE:${day(2)}`, `DTEND;VALUE=DATE:${day(3)}`, 'SUMMARY:Car Logbook test (local file)',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Car Logbook test', 'TRIGGER:-P1D', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'car-logbook-local.ics'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function App() {
  const [value, setValue] = useState('')
  const [saved, setSaved] = useState('(nothing)')
  const feed = `${location.origin}/probe/feed.ics`

  useEffect(() => {
    kv.get('text').then((row) => row && setSaved(row.value))
  }, [])

  return (
    <main style={{ font: '17px system-ui', padding: 16 }}>
      <h1>Car Logbook checks</h1>

      <h2>Storage</h2>
      <p>Saved here: <strong>{saved}</strong></p>
      <label>
        Test text <input value={value} onChange={(e) => setValue(e.target.value)} />
      </label>{' '}
      <button onClick={() => kv.put({ key: 'text', value }).then(() => setSaved(value))}>Save</button>

      <h2>One-off calendar file</h2>
      <p><a href="/probe/one-off.ics">Open file from the home lab</a></p>
      <p><button onClick={downloadLocalEvent}>Download file made on the phone</button></p>

      <h2>Calendar subscription</h2>
      <p>First way: copy this address, then in iPhone Settings open Calendar accounts, Add Account, Other, Add Subscribed Calendar.</p>
      <input readOnly value={feed} onFocus={(e) => e.target.select()} aria-label="Calendar address" style={{ width: '100%' }} />
      <p>Second way: <a href={feed.replace(/^https?:/, 'webcal:')}>subscribe link</a></p>
    </main>
  )
}

import { useEffect, useState } from 'react'
import { isInstalled } from './installed.ts'
import type { BackupInfo } from '../shared/backup.ts'
import { isEmptyDataset } from '../shared/backup.ts'
import { restartInterval } from '../shared/due.ts'
import type { Reminder, ServiceEntry } from '../shared/types.ts'
import { listBackups } from './backup/client.ts'
import { useAutoBackup } from './backup/useAutoBackup.ts'
import { repo } from './db/repo.ts'
import { colourOf, PAINT, paintStyle } from './paint.ts'
import { applyLanguage, t } from './i18n.ts'
import { Icon, type IconName } from './Icon.tsx'
import { CarHistory } from './screens/CarHistory.tsx'
import { Cars } from './screens/Cars.tsx'
import { DueNext } from './screens/DueNext.tsx'
import { EntryForm } from './screens/EntryForm.tsx'
import { FirstRun } from './screens/FirstRun.tsx'
import { NeedsHttps } from './screens/NeedsHttps.tsx'
import { Reminders } from './screens/Reminders.tsx'
import { matchingReminders, ReminderOffer, RestartOffer, wantsReminder } from './screens/RestartOffer.tsx'
import { RestoreOffer } from './screens/RestoreOffer.tsx'
import { Settings } from './screens/Settings.tsx'
import { useData, useMeta } from './useData.ts'
import { languageOf, phoneLanguage, type Strings } from '../shared/strings.ts'

type Tab = keyof Strings['tabs']
const TAB_ICONS: Record<Tab, IconName> = { due: 'due', cars: 'car', add: 'add', reminders: 'bell', settings: 'gear' }

export function App() {
  // Checked first, so nobody adds an http address to the home screen.
  const secure = window.isSecureContext
  if (secure && isInstalled()) return <Logbook />
  // There are no saved settings to read yet, so follow the phone.
  applyLanguage(phoneLanguage(navigator.language))
  return secure ? <FirstRun /> : <NeedsHttps />
}

function Logbook() {
  const { data, error } = useData()
  const meta = useMeta()
  // Set before anything below renders, so every screen reads the same language.
  applyLanguage(data ? languageOf(data.prefs) : phoneLanguage(navigator.language))
  const [copies, setCopies] = useState<BackupInfo[]>([])
  useAutoBackup(meta?.revision)
  const [tab, setTab] = useState<Tab>('due')
  const [carId, setCarId] = useState<string | null>(null)
  // The car last looked at. The whole app takes its colour, and Due next shows its odometer.
  const [shownId, setShownId] = useState<string | null>(null)
  const shown = data?.cars.find((c) => c.id === shownId) ?? data?.cars[0]
  const activeColour = colourOf(shown, data?.cars ?? [])
  const [entryId, setEntryId] = useState<string | null>(null)
  const [focusEntryId, setFocusEntryId] = useState<string | null>(null)
  const [addingCar, setAddingCar] = useState(false)
  // The reminder being marked done on the new entry form.
  const [doingId, setDoingId] = useState<string | null>(null)
  // Reminders still to be offered after saving an entry; `create` offers a new one instead.
  const [offer, setOffer] = useState<{ entry: ServiceEntry; ids: string[]; create?: boolean } | null>(null)

  const needsRestoreCheck = !!data && !!meta && !meta.restoreAnswered && isEmptyDataset(data)

  useEffect(() => {
    void navigator.storage?.persist?.()
  }, [])

  useEffect(() => {
    if (!needsRestoreCheck) return
    // Without the lab there is nothing to offer; the next open asks again.
    listBackups(window.fetch.bind(window)).then(setCopies, () => {})
  }, [needsRestoreCheck])

  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PAINT[activeColour].band)
  }, [activeColour])

  const offerRestore = needsRestoreCheck && copies.length > 0

  function go(next: Tab) {
    setTab(next)
    setEntryId(null)
    setFocusEntryId(null)
    setAddingCar(false)
    setOffer(null)
    setDoingId(null)
    if (next === 'cars') setCarId(null)
    window.scrollTo(0, 0)
  }

  function screen() {
    if (error) return <p role="alert" className="error">{t.app.openFailed(error)}</p>
    if (!data || !meta) return <p role="status">{t.app.opening}</p>
    if (offerRestore) return <RestoreOffer copies={copies} />
    const car = data.cars.find((c) => c.id === carId)
    const offered = data.reminders.find((r) => r.id === offer?.ids[0])
    if (offer && offered) {
      const next = (entry: ServiceEntry) => setOffer({ entry, ids: offer.ids.slice(1) })
      return <RestartOffer key={offered.id} data={data} entry={offer.entry} reminder={offered} onDone={next} />
    }
    if (offer?.create) return <ReminderOffer entry={offer.entry} onDone={() => setOffer(null)} />
    if (tab === 'cars') {
      return car ? (
        <CarHistory key={car.id} data={data} car={car} focusEntryId={focusEntryId} onBack={() => { setCarId(null); setFocusEntryId(null) }} onEdit={(id) => { setEntryId(id); setDoingId(null); setFocusEntryId(null); setTab('add') }} />
      ) : (
        <Cars data={data} adding={addingCar} onAdding={setAddingCar} onOpen={(id, targetEntryId) => { setCarId(id); setShownId(id); setFocusEntryId(targetEntryId ?? null); if (!targetEntryId) window.scrollTo(0, 0) }} />
      )
    }
    if (tab === 'add') {
      const first = car ?? data.cars[0]
      if (!first) {
        return (
          <>
            <h1>{t.app.newEntry}</h1>
            <p>{t.app.addCarFirst}</p>
            <button className="primary" onClick={() => { go('cars'); setAddingCar(true) }}>{t.app.addCar}</button>
          </>
        )
      }
      const entry = data.entries.find((e) => e.id === entryId) ?? null
      const from = entry ? undefined : data.reminders.find((r) => r.id === doingId)
      return <EntryForm key={entry?.id ?? from?.id ?? 'new'} data={data} entry={entry} carId={first.id} from={from} onCancel={() => { setEntryId(null); setDoingId(null); setTab(entry ? 'cars' : from ? 'due' : car ? 'cars' : 'due') }} onSaved={async (saved) => {
        // Moving the entry to another car makes it an ordinary entry.
        const done: Reminder | undefined = from?.carId === saved.carId ? from : undefined
        // Only a newly logged entry offers to move reminders on; editing one does not.
        const ids = entry ? [] : matchingReminders(data, saved).map((r) => r.id).filter((id) => id !== done?.id)
        if (done?.rule.kind === 'fixed') ids.unshift(done.id)
        else if (done && saved.date >= done.rule.lastDoneDate) {
          // If this fails, the offer screen lets the owner try again.
          await repo.saveReminder(restartInterval(done, saved)).catch(() => ids.unshift(done.id))
        }
        setCarId(saved.carId)
        setShownId(saved.carId)
        setEntryId(null)
        setFocusEntryId(null)
        setDoingId(null)
        setTab(done ? 'due' : 'cars')
        setOffer({ entry: saved, ids, create: !entry && !done && wantsReminder(data, saved) })
      }} />
    }
    if (tab === 'due') return <DueNext data={data} meta={meta} car={shown} onPick={setShownId} onDone={(r) => { setDoingId(r.id); setEntryId(null); setTab('add'); window.scrollTo(0, 0) }} />
    if (tab === 'reminders') return <Reminders data={data} onAddCar={() => { go('cars'); setAddingCar(true) }} />
    return <Settings data={data} meta={meta} />
  }

  return (
    <div style={paintStyle(activeColour)}>
      <div className="status-strip" />
      <main className="screen">{screen()}</main>
      {!offerRestore && (
        <nav className="tabs" aria-label={t.app.mainNav}>
          {(Object.keys(t.tabs) as Tab[]).map((key) => (
            <button key={key} aria-current={tab === key ? 'page' : undefined} onClick={() => go(key)}><Icon name={TAB_ICONS[key]} />{t.tabs[key]}</button>
          ))}
        </nav>
      )}
    </div>
  )
}

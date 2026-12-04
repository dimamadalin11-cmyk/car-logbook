import { useEffect, useState } from 'react'
import { isInstalled } from './installed.ts'
import { CarHistory } from './screens/CarHistory.tsx'
import { Cars } from './screens/Cars.tsx'
import { EntryForm } from './screens/EntryForm.tsx'
import { FirstRun } from './screens/FirstRun.tsx'
import { useData } from './useData.ts'

const TABS = { due: 'Due next', cars: 'Cars', add: 'Add', reminders: 'Reminders', settings: 'Settings' } as const
type Tab = keyof typeof TABS

export function App() {
  return isInstalled() ? <Logbook /> : <FirstRun />
}

function Logbook() {
  const { data, error } = useData()
  const [tab, setTab] = useState<Tab>('due')
  const [carId, setCarId] = useState<string | null>(null)
  const [entryId, setEntryId] = useState<string | null>(null)
  const [addingCar, setAddingCar] = useState(false)

  useEffect(() => {
    void navigator.storage?.persist?.()
  }, [])

  function go(next: Tab) {
    setTab(next)
    setEntryId(null)
    setAddingCar(false)
    if (next === 'cars') setCarId(null)
    window.scrollTo(0, 0)
  }

  function screen() {
    if (error) return <p role="alert" className="error">The logbook could not be opened. Close the app and open it again. ({error})</p>
    if (!data) return <p role="status">Opening your logbook…</p>
    const car = data.cars.find((c) => c.id === carId)
    if (tab === 'cars') {
      return car ? (
        <CarHistory key={car.id} data={data} car={car} onBack={() => setCarId(null)} onEdit={(id) => { setEntryId(id); setTab('add') }} />
      ) : (
        <Cars data={data} adding={addingCar} onAdding={setAddingCar} onOpen={setCarId} />
      )
    }
    if (tab === 'add') {
      const first = car ?? data.cars[0]
      if (!first) {
        return (
          <>
            <h1>New entry</h1>
            <p>Add a car first.</p>
            <button className="primary" onClick={() => { go('cars'); setAddingCar(true) }}>Add car</button>
          </>
        )
      }
      const entry = data.entries.find((e) => e.id === entryId) ?? null
      return <EntryForm key={entry?.id ?? 'new'} data={data} entry={entry} carId={first.id} onSaved={(saved) => { setCarId(saved.carId); setEntryId(null); setTab('cars') }} />
    }
    return <><h1>{TABS[tab]}</h1><p>Not built yet.</p></>
  }

  return (
    <>
      <main className="screen">{screen()}</main>
      <nav className="tabs" aria-label="Main">
        {(Object.keys(TABS) as Tab[]).map((key) => (
          <button key={key} aria-current={tab === key ? 'page' : undefined} onClick={() => go(key)}>{TABS[key]}</button>
        ))}
      </nav>
    </>
  )
}

import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'
import type { Dataset } from '../shared/types.ts'
import { repo } from './db/repo.ts'

/** The whole logbook, refreshed after every change. */
export function useData(): { data: Dataset | null; error: string | null } {
  const [state, setState] = useState<{ data: Dataset | null; error: string | null }>({ data: null, error: null })
  useEffect(() => {
    const subscription = liveQuery(() => repo.exportDataset()).subscribe({
      next: (data) => setState({ data, error: null }),
      error: (e: unknown) => setState({ data: null, error: String(e) }),
    })
    return () => subscription.unsubscribe()
  }, [])
  return state
}

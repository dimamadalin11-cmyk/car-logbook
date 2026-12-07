import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'
import type { Dataset } from '../shared/types.ts'
import { repo, type Meta } from './db/repo.ts'

/** Backup bookkeeping, refreshed after every change. */
export function useMeta(): Meta | null {
  const [meta, setMeta] = useState<Meta | null>(null)
  useEffect(() => {
    // Errors show through useData, which reads the same database.
    const subscription = liveQuery(() => repo.meta()).subscribe({ next: setMeta, error: () => {} })
    return () => subscription.unsubscribe()
  }, [])
  return meta
}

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

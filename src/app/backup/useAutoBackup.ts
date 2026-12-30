import { useEffect } from 'react'
import { repo } from '../db/repo.ts'
import { uploadIfNeeded, type UploadResult } from './client.ts'

let queue: Promise<unknown> = Promise.resolve()

/** Uploads run one after another. */
export function backUpNow(force = false): Promise<UploadResult> {
  const result = queue.then(() => uploadIfNeeded({ repo, fetch: window.fetch.bind(window), now: () => new Date(), force }))
  queue = result.catch(() => {})
  return result
}

const quietly = () => void backUpNow().catch(() => {}) // a failure stays visible as "not yet backed up"

/** Uploads on open, on return to the foreground, when back online, and 5 seconds after the last change. */
export function useAutoBackup(revision: number | undefined) {
  useEffect(() => {
    quietly()
    const onVisible = () => document.visibilityState === 'visible' && quietly()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', quietly)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', quietly)
    }
  }, [])
  useEffect(() => {
    if (!revision) return
    const timer = setTimeout(quietly, 5000)
    return () => clearTimeout(timer)
  }, [revision])
}

import { romanianDate } from './romanian-date.ts'

/** Keeps the latest copy of each of the 30 latest days with a backup, and of the 12 latest months. */
export function selectForDeletion(files: { id: string; storedAt: Date }[]): string[] {
  const newestFirst = [...files].sort((a, b) => b.storedAt.getTime() - a.storedAt.getTime())
  const keep = new Set<string>()
  // Key length 10 is a day (YYYY-MM-DD), 7 is a month (YYYY-MM).
  for (const [length, limit] of [[10, 30], [7, 12]] as const) {
    const seen = new Set<string>()
    for (const file of newestFirst) {
      const key = romanianDate(file.storedAt).slice(0, length)
      if (seen.has(key)) continue
      if (seen.size === limit) break
      seen.add(key)
      keep.add(file.id)
    }
  }
  return files.filter((f) => !keep.has(f.id)).map((f) => f.id)
}

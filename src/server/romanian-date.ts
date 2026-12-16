import type { ISODate } from '../shared/types.ts'

// The container runs on UTC, where the day changes two or three hours after it does for the owner.
const format = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit' })

export const romanianDate = (time: Date): ISODate => format.format(time)

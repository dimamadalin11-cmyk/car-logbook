export type Language = 'en' | 'ro'

export const APP_NAME = 'Car Logbook'

const en = {
  calendar: {
    estimated: 'estimated',
    estimatedNote: 'Date estimated from your recent odometer readings.',
    carFallback: 'Car',
  },
}

export type Strings = typeof en

export const ro: Strings = {
  calendar: {
    estimated: 'estimat',
    estimatedNote: 'Dată estimată din ultimele citiri ale kilometrajului.',
    carFallback: 'Mașină',
  },
}

export const STRINGS: Record<Language, Strings> = { en, ro }

export const languageOf = (prefs: { language?: Language }): Language => prefs.language ?? 'en'

export const phoneLanguage = (tag: string): Language => (tag.toLowerCase().startsWith('ro') ? 'ro' : 'en')

const roPlural = new Intl.PluralRules('ro')

/** Romanian counting: "1 lună", "19 luni", "20 de luni". */
export function roCount(n: number, one: string, many: string): string {
  const form = roPlural.select(n)
  return form === 'one' ? `${n} ${one}` : form === 'few' ? `${n} ${many}` : `${n} de ${many}`
}

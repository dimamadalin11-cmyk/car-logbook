import { STRINGS, type Language, type Strings } from '../shared/strings.ts'

export let lang: Language = 'en'
export let t: Strings = STRINGS.en

/** Read `t` at render time: a value built from it at module level keeps the old language. */
export function applyLanguage(next: Language): void {
  lang = next
  t = STRINGS[next]
  if (typeof document !== 'undefined') document.documentElement.lang = next
}

import { t } from '../i18n.ts'

/** Shown on an http address, where the browser withholds functions the app needs. */
export function NeedsHttps() {
  return (
    <main className="screen">
      <h1>{t.needsHttps.title}</h1>
      <p>{t.needsHttps.why}</p>
      <p>{t.needsHttps.dataStays}</p>
    </main>
  )
}

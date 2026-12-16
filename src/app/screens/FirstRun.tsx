import { APP_NAME } from '../../shared/strings.ts'
import { t } from '../i18n.ts'

export function FirstRun() {
  return (
    <main className="screen">
      <h1>{t.firstRun.title}</h1>
      <p>{t.firstRun.why}</p>
      <ol>
        <li>{t.firstRun.share}</li>
        <li>{t.firstRun.choose} <strong>{t.firstRun.addToHome}</strong>.</li>
        <li>{t.firstRun.open} <strong>{APP_NAME}</strong> {t.firstRun.fromHome}</li>
      </ol>
    </main>
  )
}

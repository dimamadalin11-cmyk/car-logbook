import { defineConfig, devices } from '@playwright/test'

const preview = (dir: string, port: number, env: string) => ({
  command: `${env} npx vite build --outDir ${dir} && npx vite preview --outDir ${dir} --port ${port} --strictPort --bypass-lock`,
  port,
  reuseExistingServer: false,
})

export default defineConfig({
  testDir: 'tests/e2e',
  reporter: 'line',
  // Service workers are blocked so tests can stand in for the home lab; offline.spec.ts allows them.
  use: { ...devices['iPhone 14'], baseURL: 'http://localhost:4173', serviceWorkers: 'block' },
  // The first build lets tests run in a browser tab; the second behaves like production.
  webServer: [preview('dist-e2e', 4173, 'VITE_ALLOW_BROWSER=1'), preview('dist-gate', 4174, 'VITE_ALLOW_BROWSER=0')],
})

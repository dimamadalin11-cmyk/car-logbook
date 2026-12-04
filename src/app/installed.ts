/** True when opened from the home screen. The build flag lets browser tests skip the check. */
export function isInstalled(): boolean {
  if (import.meta.env.VITE_ALLOW_BROWSER === '1') return true
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return standalone || window.matchMedia('(display-mode: standalone)').matches
}

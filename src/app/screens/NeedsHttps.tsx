/** Shown on an http address, where the browser withholds functions the app needs. */
export function NeedsHttps() {
  return (
    <main className="screen">
      <h1>Open the https address</h1>
      <p>The app cannot run on an address that starts with http://. Open it at your Tailscale address, which starts with https://.</p>
      <p>Your saved data stays with that address.</p>
    </main>
  )
}

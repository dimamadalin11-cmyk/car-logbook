/** A hatchback seen from the side, in the car's colour. Decoration only. */
export function CarArt() {
  return (
    <svg className="car-art" data-icon="car" viewBox="0 0 316 112" aria-hidden="true">
      <ellipse cx="158" cy="107" rx="150" ry="5" opacity=".28" />
      <path className="car-body" d="M12 84C8 68 14 58 40 52L92 43C116 21 142 11 182 11C228 11 252 17 270 40L292 48C304 54 306 68 303 84Q302 90 292 90H22Q13 90 12 84Z" />
      <path fill="#1b1f29" d="M112 43C130 27 146 20 174 19V44L108 46ZM182 19C218 18 238 23 252 42L182 44Z" />
      <path fill="none" stroke="#000" strokeOpacity=".28" strokeWidth="2" d="M178 48V84M108 50C102 62 104 76 112 86M250 48C254 58 250 66 240 70" />
      <path fill="none" stroke="#000" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" d="M188 54h14M118 55h12" />
      <path fill="#fff6cf" d="M17 61L40 55L44 62L16 68Z" />
      <path fill="#7d0b14" d="M288 50L301 57V66L290 62Z" />
      {[72, 246].map((x) => (
        <g key={x} fill="#15161a">
          <circle cx={x} cy="86" r="23" />
          <circle cx={x} cy="86" r="13" fill="#d9dce2" />
          <circle cx={x} cy="86" r="4" />
        </g>
      ))}
    </svg>
  )
}

/** The car on its road, for the bottom of a coloured band. */
export function Road() {
  return <div className="road"><CarArt /></div>
}

export function Plate({ text }: { text: string }) {
  if (!text) return null
  return <span className="plate"><i aria-hidden="true">RO</i><b>{text}</b></span>
}

import type { CSSProperties } from 'react'
import { CAR_COLOURS, type CarColour } from '../shared/colours.ts'
import type { Car } from '../shared/types.ts'

/** `band` is the background white text sits on; `body` is the car drawing, light enough to stand out from it. */
export const PAINT: Record<CarColour, { band: string; body: string }> = {
  red: { band: '#c8202f', body: '#f04250' },
  blue: { band: '#1553b5', body: '#4b8bf0' },
  green: { band: '#1c6b45', body: '#3fa873' },
  orange: { band: '#b5480a', body: '#f58b3c' },
  brown: { band: '#6b4630', body: '#a87652' },
  black: { band: '#33363f', body: '#0f1014' },
  grey: { band: '#5a616c', body: '#a3abb7' },
  white: { band: '#4f6475', body: '#ffffff' },
}

/** The car's own colour, or one by its place in the list, so two cars without a colour still look different. */
export function colourOf(car: Car | undefined, cars: Car[]): CarColour {
  if (!car) return 'blue'
  return car.colour ?? CAR_COLOURS[Math.max(cars.indexOf(car), 0) % CAR_COLOURS.length]!
}

/** Sets the colour for everything inside the element that gets this style. */
export const paintStyle = (colour: CarColour) => ({ '--paint': PAINT[colour].band, '--body': PAINT[colour].body }) as CSSProperties

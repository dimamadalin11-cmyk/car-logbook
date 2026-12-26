/** The paint colours a car can have. Values are saved with the car, so names here must not change. */
export const CAR_COLOURS = ['red', 'blue', 'green', 'orange', 'brown', 'black', 'grey', 'white'] as const
export type CarColour = (typeof CAR_COLOURS)[number]

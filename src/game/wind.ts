import { RAD } from './projectile'

export type Wind = Readonly<{ strength: number; angle: number; x: number; y: number }>

// Degrees run counterclockwise from right. Screen coordinates increase downward.
export function windAt(strength: number, angle = 0): Wind {
  if (!strength) return { strength: 0, angle: 0, x: 0, y: 0 }
  const x = angle === 90 || angle === 270 ? 0 : strength * Math.cos(angle * RAD)
  const y = angle === 0 || angle === 180 ? 0 : -strength * Math.sin(angle * RAD)
  return { strength, angle, x, y }
}

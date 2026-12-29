// Scale only displayed values so hit rounding and combat rules stay in simulation units.
export function displayPoints(value: number) {
  return value * 10
}

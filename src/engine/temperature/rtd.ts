/**
 * Platinum RTD (IEC 60751, α = 0.00385) — Callendar–Van Dusen equation.
 *   t ≥ 0 °C : R = R0 (1 + A t + B t²)
 *   t < 0 °C : R = R0 (1 + A t + B t² + C (t − 100) t³)
 */
export const CVD = { A: 3.9083e-3, B: -5.775e-7, C: -4.183e-12 } as const;

export function rtdResistance(tC: number, r0 = 100): number {
  const { A, B, C } = CVD;
  if (tC >= 0) return r0 * (1 + A * tC + B * tC * tC);
  return r0 * (1 + A * tC + B * tC * tC + C * (tC - 100) * tC ** 3);
}

/** Temperature from resistance (exact for t ≥ 0, Newton iteration below 0 °C). */
export function rtdTemperature(r: number, r0 = 100): number {
  const { A, B } = CVD;
  if (r >= r0) {
    return (-A + Math.sqrt(A * A - 4 * B * (1 - r / r0))) / (2 * B);
  }
  let t = (r / r0 - 1) / A;
  for (let i = 0; i < 30; i++) {
    const f = rtdResistance(t, r0) - r;
    const d = (rtdResistance(t + 0.001, r0) - rtdResistance(t - 0.001, r0)) / 0.002;
    t -= f / d;
  }
  return t;
}

export type Wiring = 2 | 3 | 4;

/**
 * Resistance the transmitter "sees" for each wiring method.
 *  2-wire: both lead resistances add to the sensor.
 *  3-wire: lead 1 is cancelled by lead 3; any mismatch between them remains.
 *  4-wire: current and sense leads are separate; leads have no effect.
 */
export function measuredResistance(rSensor: number, wiring: Wiring, leadOhms: number, mismatchOhms = 0): number {
  if (wiring === 2) return rSensor + 2 * leadOhms;
  if (wiring === 3) return rSensor + mismatchOhms;
  return rSensor;
}

/** Copper lead resistance (one conductor) for a length (m) and cross-section (mm²). */
export function leadOhms(lengthM: number, areaMm2: number): number {
  return (0.01724 * lengthM) / areaMm2;
}

/** IEC 60751 tolerance classes, ± °C at temperature t. */
export const RTD_CLASS = {
  AA: (t: number) => 0.1 + 0.0017 * Math.abs(t),
  A: (t: number) => 0.15 + 0.002 * Math.abs(t),
  B: (t: number) => 0.3 + 0.005 * Math.abs(t),
} as const;

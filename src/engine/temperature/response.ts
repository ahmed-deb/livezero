/**
 * First-order sensor response (sensor + thermowell).
 * After a step change the reading follows T(t) = T0 + (T1 − T0)(1 − e^(−t/τ)).
 */

export function firstOrderStep(t: number, t0: number, t1: number, tau: number): number {
  if (tau <= 0) return t1;
  return t0 + (t1 - t0) * (1 - Math.exp(-t / tau));
}

/** Time to reach a fraction of the step (0.632 → τ, 0.9 → 2.30 τ, 0.99 → 4.6 τ). */
export function timeToFraction(fraction: number, tau: number): number {
  return -tau * Math.log(1 - fraction);
}

/** Two first-order lags in series (sensor inside a thermowell). */
export function twoLagStep(t: number, t0: number, t1: number, tau1: number, tau2: number): number {
  if (Math.abs(tau1 - tau2) < 1e-6) {
    const tau = tau1;
    return t0 + (t1 - t0) * (1 - (1 + t / tau) * Math.exp(-t / tau));
  }
  const r = 1 - (tau1 * Math.exp(-t / tau1) - tau2 * Math.exp(-t / tau2)) / (tau1 - tau2);
  return t0 + (t1 - t0) * r;
}

export interface Assembly {
  name: string;
  sensorTau: number; // s
  wellTau: number; // s, 0 = bare sensor
}

/** Typical, illustrative time constants in moving water. */
export const ASSEMBLIES: Assembly[] = [
  { name: 'Bare 3 mm sheathed sensor', sensorTau: 2, wellTau: 0 },
  { name: '6 mm sensor in a tapered thermowell', sensorTau: 6, wellTau: 10 },
  { name: '6 mm sensor in a heavy straight thermowell', sensorTau: 6, wellTau: 30 },
  { name: '6 mm sensor in a thermowell with an air gap', sensorTau: 25, wellTau: 30 },
];

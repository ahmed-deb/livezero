/**
 * Reynolds number: ratio of inertial to viscous forces.
 *   Re = ρ · v · D / μ
 */

export interface Fluid {
  name: string;
  rho: number; // kg/m³
  mu: number; // Pa·s (dynamic viscosity)
}

/** Typical values at the stated conditions. */
export const FLUIDS: Fluid[] = [
  { name: 'Water, 20 °C', rho: 998, mu: 1.002e-3 },
  { name: 'Water, 80 °C', rho: 972, mu: 0.355e-3 },
  { name: 'Light crude oil', rho: 850, mu: 10e-3 },
  { name: 'Heavy fuel oil, 50 °C', rho: 960, mu: 0.3 },
  { name: 'Air, 20 °C, 1 atm', rho: 1.2, mu: 1.81e-5 },
  { name: 'Natural gas, 20 bar', rho: 15, mu: 1.1e-5 },
];

export function reynolds(rho: number, vMs: number, dM: number, mu: number): number {
  return (rho * vMs * dM) / mu;
}

export type Regime = 'laminar' | 'transitional' | 'turbulent';

export function regime(re: number): Regime {
  if (re < 2300) return 'laminar';
  if (re < 4000) return 'transitional';
  return 'turbulent';
}

/** Velocity from volumetric flow (m³/h) and pipe inner diameter (m). */
export function velocity(qM3h: number, dM: number): number {
  return qM3h / 3600 / ((Math.PI * dM * dM) / 4);
}

/**
 * Normalised velocity profile u/u_max at radius fraction r (0 centre … 1 wall).
 * Laminar: parabola. Turbulent: 1/n power law with n from Re (≈7 at Re 1e5).
 */
export function profile(r: number, re: number): number {
  const rr = Math.min(Math.abs(r), 1);
  if (re < 2300) return 1 - rr * rr;
  const n = Math.max(6, Math.min(10, 1.03 * Math.log(re) - 3.6));
  return Math.pow(1 - rr, 1 / n);
}

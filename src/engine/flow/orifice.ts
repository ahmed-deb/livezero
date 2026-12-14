/**
 * Orifice plate and Venturi tube (ISO 5167) for incompressible flow (liquids; ε = 1).
 *   qm = C / √(1 − β⁴) · ε · (π/4)·d² · √(2·ΔP·ρ)
 * Orifice C: Reader-Harris/Gallagher equation, corner tappings, D ≥ 71.12 mm.
 */

export type Element = 'orifice' | 'venturi';

/** Discharge coefficient, Reader-Harris/Gallagher, corner tappings. */
export function orificeC(beta: number, reD: number): number {
  const A = Math.pow((19000 * beta) / reD, 0.8);
  return (
    0.5961 +
    0.0261 * beta ** 2 -
    0.216 * beta ** 8 +
    0.000521 * Math.pow((1e6 * beta) / reD, 0.7) +
    (0.0188 + 0.0063 * A) * Math.pow(beta, 3.5) * Math.pow(1e6 / reD, 0.3)
  );
}

/** Machined convergent Venturi tube. */
export const VENTURI_C = 0.995;

export interface MeterSpec {
  element: Element;
  D: number; // pipe ID, m
  beta: number; // d/D
  rho: number; // kg/m³
  mu: number; // Pa·s
}

/** Mass flow (kg/s) for a DP (Pa). Iterates because C depends on Re. */
export function massFlow(spec: MeterSpec, dpPa: number): number {
  if (dpPa <= 0) return 0;
  const { D, beta, rho, mu } = spec;
  const d = beta * D;
  const area = (Math.PI / 4) * d * d;
  const E = 1 / Math.sqrt(1 - beta ** 4);
  let C = spec.element === 'venturi' ? VENTURI_C : 0.6;
  let qm = 0;
  for (let i = 0; i < 20; i++) {
    qm = C * E * area * Math.sqrt(2 * dpPa * rho);
    if (spec.element === 'venturi') break;
    const re = (4 * qm) / (Math.PI * mu * D);
    C = orificeC(beta, Math.max(re, 1));
  }
  return qm;
}

/** DP (Pa) needed for a mass flow (kg/s). */
export function dpForFlow(spec: MeterSpec, qm: number): number {
  if (qm <= 0) return 0;
  const { D, beta, rho, mu } = spec;
  const d = beta * D;
  const area = (Math.PI / 4) * d * d;
  const E = 1 / Math.sqrt(1 - beta ** 4);
  const re = (4 * qm) / (Math.PI * mu * D);
  const C = spec.element === 'venturi' ? VENTURI_C : orificeC(beta, re);
  const k = C * E * area;
  return (qm / k) ** 2 / (2 * rho);
}

/** Permanent pressure loss (Pa) after the element. */
export function permanentLoss(spec: MeterSpec, dpPa: number, C = 0.6): number {
  if (spec.element === 'venturi') return 0.12 * dpPa; // typically 5–20 % of DP
  const b = spec.beta;
  const s = Math.sqrt(1 - b ** 4 * (1 - C * C));
  return ((s - C * b * b) / (s + C * b * b)) * dpPa;
}

/** DP transmitter output for a DP, with or without square-root extraction. Returns % of range. */
export function transmitterPercent(dp: number, dpMax: number, sqrtExtraction: boolean): number {
  const x = Math.max(0, Math.min(dp / dpMax, 1.0));
  return (sqrtExtraction ? Math.sqrt(x) : x) * 100;
}

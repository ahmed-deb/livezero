/**
 * Pressure through a control valve: drop to the vena contracta, then partial recovery.
 *   P_vc = P1 − (P1 − P2) / FL²
 */
import { chokedDp } from './sizing';

export type FlowState = 'normal' | 'incipient' | 'cavitating' | 'choked' | 'flashing';

export interface CavitationResult {
  pvc: number;
  state: FlowState;
  /** Cavitation index σ = (P1 − Pv) / (P1 − P2). Larger = safer. */
  sigma: number;
  dpChoked: number;
}

export function analyse(p1: number, p2: number, pv: number, FL: number, pc = 221): CavitationResult {
  const dp = p1 - p2;
  const pvc = p1 - dp / (FL * FL);
  const sigma = dp > 0 ? (p1 - pv) / dp : Infinity;
  const dpChoked = chokedDp(p1, pv, pc, FL);
  // Simplified thresholds (teaching model). Local turbulence makes bubbles form before the
  // *average* vena-contracta pressure reaches Pv, so cavitation starts well before choking.
  const xIncipient = 0.5 * FL * FL; //  ΔP / (P1 − Pv) where the first bubbles appear
  const xCavitating = 0.75 * FL * FL; // fully developed, damaging cavitation
  const x = dp / Math.max(p1 - pv, 1e-9);
  let state: FlowState = 'normal';
  if (p2 <= pv) state = 'flashing';
  else if (dp >= dpChoked) state = 'choked';
  else if (x >= xCavitating) state = 'cavitating';
  else if (x >= xIncipient) state = 'incipient';
  return { pvc, state, sigma, dpChoked };
}

/** Pressure profile along the valve for plotting: position 0 (inlet) … 1 (outlet). */
export function profile(p1: number, p2: number, FL: number): [number, number][] {
  const pvc = p1 - (p1 - p2) / (FL * FL);
  const pts: [number, number][] = [];
  for (let i = 0; i <= 60; i++) {
    const x = i / 60;
    let p: number;
    if (x < 0.2) p = p1;
    else if (x < 0.45) {
      const s = (x - 0.2) / 0.25;
      p = p1 + (pvc - p1) * (0.5 - 0.5 * Math.cos(Math.PI * s));
    } else if (x < 0.8) {
      const s = (x - 0.45) / 0.35;
      p = pvc + (p2 - pvc) * (1 - Math.exp(-4 * s)) / (1 - Math.exp(-4));
    } else p = p2;
    pts.push([x, p]);
  }
  return pts;
}

/** Vapour pressure of water (bar abs) — Antoine equation, 1–100 °C. */
export function waterVapourPressure(tC: number): number {
  const mmHg = Math.pow(10, 8.07131 - 1730.63 / (233.426 + tC));
  return mmHg * 0.001_333_22;
}

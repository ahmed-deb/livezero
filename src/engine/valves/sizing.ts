/**
 * Liquid control valve sizing (IEC 60534-2-1, simplified: no piping geometry factor).
 *   Kv = Q · √(SG / ΔP)      Q in m³/h, ΔP in bar
 *   Cv = 1.156 · Kv          Cv: US gal/min at 1 psi
 * Choked flow limits the usable ΔP to FL² · (P1 − FF·Pv).
 */

export function kv(qM3h: number, dpBar: number, sg: number): number {
  return qM3h * Math.sqrt(sg / dpBar);
}

export const CV_PER_KV = 1.156;

export function cvFromKv(k: number): number {
  return k * CV_PER_KV;
}

/** Liquid critical pressure ratio factor. */
export function ff(pvBar: number, pcBar: number): number {
  return 0.96 - 0.28 * Math.sqrt(pvBar / pcBar);
}

/** Largest ΔP (bar) that still increases flow; beyond it flow is choked. */
export function chokedDp(p1Bar: number, pvBar: number, pcBar: number, FL: number): number {
  return FL * FL * (p1Bar - ff(pvBar, pcBar) * pvBar);
}

export interface SizingInput {
  qM3h: number;
  p1Bar: number; // absolute
  p2Bar: number; // absolute
  sg: number;
  pvBar: number; // vapour pressure, absolute
  pcBar: number; // critical pressure, absolute
  FL: number;
}

export interface SizingResult {
  dp: number;
  dpChoked: number;
  dpSizing: number;
  choked: boolean;
  kv: number;
  cv: number;
}

export function sizeLiquid(i: SizingInput): SizingResult {
  const dp = i.p1Bar - i.p2Bar;
  const dpChoked = chokedDp(i.p1Bar, i.pvBar, i.pcBar, i.FL);
  const choked = dp >= dpChoked;
  const dpSizing = Math.min(dp, dpChoked);
  const k = kv(i.qM3h, dpSizing, i.sg);
  return { dp, dpChoked, dpSizing, choked, kv: k, cv: cvFromKv(k) };
}

/** Typical rated Cv of full-port globe valves (equal %, for illustration — always use vendor data). */
export const GLOBE_CV: { size: string; cv: number; FL: number }[] = [
  { size: '1"', cv: 12, FL: 0.9 },
  { size: '1½"', cv: 28, FL: 0.9 },
  { size: '2"', cv: 50, FL: 0.9 },
  { size: '3"', cv: 110, FL: 0.9 },
  { size: '4"', cv: 195, FL: 0.9 },
  { size: '6"', cv: 400, FL: 0.85 },
  { size: '8"', cv: 640, FL: 0.85 },
];

/** Travel (0–1) of an equal-% valve with rated Cv needed to pass a required Cv. */
export function travelForCv(cvRequired: number, cvRated: number, R = 50): number {
  const f = cvRequired / cvRated;
  if (f >= 1) return 1;
  if (f <= 1 / R) return 0;
  return 1 + Math.log(f) / Math.log(R);
}

/** Pick the smallest valve that passes the flow at ≤ 80 % travel. */
export function selectValve(cvRequired: number) {
  return GLOBE_CV.map((v) => ({ ...v, travel: travelForCv(cvRequired, v.cv) })).find((v) => v.travel <= 0.8 && cvRequired <= v.cv);
}

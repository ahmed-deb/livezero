/**
 * Control valve flow characteristics.
 * Inherent = relative flow vs travel at constant ΔP across the valve.
 * Installed = what you actually get in a pipe system where ΔP across the valve changes with flow.
 */

export type Characteristic = 'linear' | 'equal-percentage' | 'quick-opening';

/** Inherent relative flow coefficient f(x) for travel x (0–1). Rangeability R for equal %. */
export function inherent(c: Characteristic, x: number, R = 50): number {
  const t = Math.min(Math.max(x, 0), 1);
  switch (c) {
    case 'linear':
      return t;
    case 'equal-percentage':
      return t === 0 ? 0 : Math.pow(R, t - 1);
    case 'quick-opening':
      return Math.sqrt(t);
  }
}

/**
 * Installed relative flow q/q_max for valve authority N (0–1):
 *   N = ΔP across valve at full flow / total system ΔP
 *   q = f / √(N + (1 − N) f²)
 */
export function installed(c: Characteristic, x: number, authority: number, R = 50): number {
  const f = inherent(c, x, R);
  const N = Math.min(Math.max(authority, 0.01), 1);
  return f / Math.sqrt(N + (1 - N) * f * f);
}

/** Local gain d(q)/d(x) of the installed characteristic (1 = ideal linear loop gain). */
export function installedGain(c: Characteristic, x: number, authority: number): number {
  const h = 0.005;
  const a = Math.max(0, x - h);
  const b = Math.min(1, x + h);
  return (installed(c, b, authority) - installed(c, a, authority)) / (b - a);
}

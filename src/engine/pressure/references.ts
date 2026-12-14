/**
 * Pressure references: absolute, gauge, differential.
 *
 *   absolute = measured from a perfect vacuum           → bar(a)
 *   gauge    = measured from the local atmosphere       → bar(g)   (negative = vacuum)
 *   diff     = one process pressure minus another      → bar(d)
 */

export function gaugeFromAbsolute(absBar: number, atmBar: number): number {
  return absBar - atmBar;
}

export function absoluteFromGauge(gaugeBar: number, atmBar: number): number {
  return gaugeBar + atmBar;
}

export function differential(highBar: number, lowBar: number): number {
  return highBar - lowBar;
}

/** Vacuum as a positive number (how far below atmosphere), or 0 if not under vacuum. */
export function vacuumBar(absBar: number, atmBar: number): number {
  return Math.max(0, atmBar - absBar);
}

export type Reference = 'absolute' | 'gauge' | 'vacuum';

/** Which kind of pressure the value represents relative to atmosphere. */
export function describe(absBar: number, atmBar: number): Reference {
  if (absBar < atmBar - 1e-9) return 'vacuum';
  return 'gauge';
}

/**
 * Calibration of an analog (4–20 mA) pressure transmitter.
 *
 * The simulated transmitter has hidden zero, span and hysteresis errors.
 * Zero and span can be corrected with trims (like a HART lower/upper sensor trim);
 * hysteresis cannot — it is mechanical, and has to fit inside the tolerance.
 */

import { pvToMa } from '@/engine/signals/scaling';

export interface Transmitter {
  lrv: number;
  urv: number;
  /** Offset error at the output, mA. */
  zeroErrMa: number;
  /** Gain error as a fraction (−0.01 = reads 1 % low at full scale). */
  spanErr: number;
  /** Total width of the hysteresis loop, mA. */
  hysteresisMa: number;
  /** Trims applied by the technician. */
  trim: { offsetMa: number; gain: number };
}

export type Direction = 'up' | 'down';

/** Output before trims, approaching `pv` from below (up) or above (down). */
function rawOutput(t: Transmitter, pv: number, dir: Direction): number {
  const ideal = pvToMa(pv, { lrv: t.lrv, urv: t.urv });
  const withSpan = 4 + (ideal - 4) * (1 + t.spanErr);
  const hyst = (dir === 'up' ? -1 : 1) * (t.hysteresisMa / 2);
  return withSpan + t.zeroErrMa + hyst;
}

/** What the transmitter actually sends. */
export function output(t: Transmitter, pv: number, dir: Direction): number {
  const raw = rawOutput(t, pv, dir);
  return 4 + t.trim.gain * (raw - 4 - t.trim.offsetMa);
}

/** Zero trim: performed with LRV applied. Makes the output read exactly 4 mA there (approached from below). */
export function zeroTrim(t: Transmitter): Transmitter {
  const raw = rawOutput(t, t.lrv, 'up');
  return { ...t, trim: { ...t.trim, offsetMa: raw - 4 } };
}

/** Span (upper) trim: performed with URV applied, after the zero trim. */
export function spanTrim(t: Transmitter): Transmitter {
  const raw = rawOutput(t, t.urv, 'up');
  return { ...t, trim: { ...t.trim, gain: 16 / (raw - 4 - t.trim.offsetMa) } };
}

/** Error in % of span: (measured − expected) / 16 mA × 100. */
export function errorPctSpan(measuredMa: number, expectedMa: number): number {
  return ((measuredMa - expectedMa) / 16) * 100;
}

/** The standard 5-point up/down test: 0-25-50-75-100-75-50-25-0 %. */
export const FIVE_POINT: { pct: number; dir: Direction }[] = [
  { pct: 0, dir: 'up' },
  { pct: 25, dir: 'up' },
  { pct: 50, dir: 'up' },
  { pct: 75, dir: 'up' },
  { pct: 100, dir: 'up' },
  { pct: 75, dir: 'down' },
  { pct: 50, dir: 'down' },
  { pct: 25, dir: 'down' },
  { pct: 0, dir: 'down' },
];

export interface TestPoint {
  pct: number;
  dir: Direction;
  appliedBar: number;
  expectedMa: number;
  measuredMa: number;
  errorPct: number;
  pass: boolean;
}

export function runPoint(t: Transmitter, pct: number, dir: Direction, tolerancePct: number): TestPoint {
  const appliedBar = t.lrv + (pct / 100) * (t.urv - t.lrv);
  const expectedMa = 4 + 0.16 * pct;
  const measuredMa = output(t, appliedBar, dir);
  const errorPct = errorPctSpan(measuredMa, expectedMa);
  return { pct, dir, appliedBar, expectedMa, measuredMa, errorPct, pass: Math.abs(errorPct) <= tolerancePct + 1e-9 };
}

/** Largest gap between up and down readings at the same point, in % of span. */
export function hysteresisPct(points: TestPoint[]): number {
  let max = 0;
  for (const u of points.filter((p) => p.dir === 'up')) {
    const d = points.find((p) => p.dir === 'down' && p.pct === u.pct);
    if (d) max = Math.max(max, Math.abs(u.measuredMa - d.measuredMa) / 0.16);
  }
  return max;
}

/** Make a transmitter with plausible random errors. `seed` makes it repeatable. */
export function randomTransmitter(seed: number, lrv = 0, urv = 10): Transmitter {
  const rnd = mulberry32(seed);
  const sign = () => (rnd() < 0.5 ? -1 : 1);
  return {
    lrv,
    urv,
    zeroErrMa: sign() * (0.06 + rnd() * 0.08), //    0.4–0.9 % of span
    spanErr: sign() * (0.006 + rnd() * 0.008), //    0.6–1.4 % at full scale
    hysteresisMa: 0.01 + rnd() * 0.015, //           0.06–0.16 % of span
    trim: { offsetMa: 0, gain: 1 },
  };
}

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 4–20 mA signal engine.
 *
 * Pure functions only — no UI. Every lab that shows an analog signal uses these,
 * and every function is covered by tests in tests/engine/scaling.test.ts.
 *
 * References:
 *  - ISA-50.00.01 / IEC 60381-1: 4–20 mA analog signal
 *  - NAMUR NE 43: signal levels for failure information of digital transmitters
 */

/** Calibrated range of an instrument in engineering units. */
export interface Range {
  /** Lower Range Value — the process value that gives 4 mA (0 %). */
  lrv: number;
  /** Upper Range Value — the process value that gives 20 mA (100 %). */
  urv: number;
}

/** Analog signal standards a receiver can be configured for. */
export type SignalStandard = '4-20' | '0-20';

export const SIGNAL = {
  '4-20': { min: 4, max: 20 },
  '0-20': { min: 0, max: 20 },
} as const satisfies Record<SignalStandard, { min: number; max: number }>;

/** NAMUR NE 43 limits in mA. */
export const NE43 = {
  failLowMax: 3.6, //       ≤ 3.6 mA  → failure (downscale)
  measureMin: 3.8, //   3.8 – 20.5 mA → valid measurement (incl. saturation)
  measureMax: 20.5,
  failHighMin: 21.0, //     ≥ 21 mA  → failure (upscale)
} as const;

/** Below this the loop is effectively carrying no current: open circuit / no power. */
export const OPEN_LOOP_MAX_MA = 0.5;

/* ------------------------------------------------------------------ */
/* Scaling                                                             */
/* ------------------------------------------------------------------ */

/** Process value → percent of span (0–100, not clamped). */
export function pvToPercent(pv: number, range: Range): number {
  const span = range.urv - range.lrv;
  if (span === 0) throw new RangeError('Range span cannot be zero (LRV = URV).');
  return ((pv - range.lrv) / span) * 100;
}

/** Percent of span → process value. */
export function percentToPv(percent: number, range: Range): number {
  return range.lrv + (percent / 100) * (range.urv - range.lrv);
}

/** Percent of span → loop current (mA), not clamped. */
export function percentToMa(percent: number, standard: SignalStandard = '4-20'): number {
  const { min, max } = SIGNAL[standard];
  return min + (percent / 100) * (max - min);
}

/** Loop current (mA) → percent of span, not clamped. */
export function maToPercent(ma: number, standard: SignalStandard = '4-20'): number {
  const { min, max } = SIGNAL[standard];
  return ((ma - min) / (max - min)) * 100;
}

/** Process value → loop current. Ideal transmitter, no saturation. */
export function pvToMa(pv: number, range: Range, standard: SignalStandard = '4-20'): number {
  return percentToMa(pvToPercent(pv, range), standard);
}

/** Loop current → process value, as a receiver (PLC/DCS) would calculate it. */
export function maToPv(ma: number, range: Range, standard: SignalStandard = '4-20'): number {
  return percentToPv(maToPercent(ma, standard), range);
}

/**
 * Real transmitter output: like pvToMa but saturated to the NE 43 measurement
 * band (3.8–20.5 mA) when the process goes outside the calibrated range.
 * For 0–20 mA devices the output simply clamps to 0–20.5 mA.
 */
export function transmitterOutput(pv: number, range: Range, standard: SignalStandard = '4-20'): number {
  const ma = pvToMa(pv, range, standard);
  const lo = standard === '4-20' ? NE43.measureMin : 0;
  return clamp(ma, lo, NE43.measureMax);
}

/* ------------------------------------------------------------------ */
/* Faults & diagnosis                                                  */
/* ------------------------------------------------------------------ */

export type FaultMode = 'none' | 'wire-break' | 'fail-low' | 'fail-high';

/** Loop current seen by the receiver for a given fault, overriding the normal output. */
export function applyFault(normalMa: number, fault: FaultMode): number {
  switch (fault) {
    case 'wire-break':
      return 0; // open circuit — nothing flows
    case 'fail-low':
      return 3.6; // NE 43 downscale failure signal (≤ 3.6 mA)
    case 'fail-high':
      return 21.0; // NE 43 upscale failure signal (≥ 21 mA)
    default:
      return normalMa;
  }
}

export type SignalStatus =
  | 'open-loop' //     ~0 mA: broken wire, no power
  | 'fail-low' //      ≤ 3.6 mA
  | 'indeterminate' // 3.6–3.8 or 20.5–21 mA: neither valid nor a declared failure
  | 'under-range' //   3.8–4.0 mA: process below LRV, transmitter saturated low
  | 'normal' //        4–20 mA
  | 'over-range' //    20–20.5 mA: process above URV, transmitter saturated high
  | 'fail-high'; //    ≥ 21 mA

/**
 * Classify a loop current per NAMUR NE 43.
 * Only meaningful for 4–20 mA receivers — that is the whole point of the live zero.
 */
export function classifyNE43(ma: number): SignalStatus {
  if (ma <= OPEN_LOOP_MAX_MA) return 'open-loop';
  if (ma <= NE43.failLowMax) return 'fail-low';
  if (ma < NE43.measureMin) return 'indeterminate';
  if (ma < 4) return 'under-range';
  if (ma <= 20) return 'normal';
  if (ma <= NE43.measureMax) return 'over-range';
  if (ma < NE43.failHighMin) return 'indeterminate';
  return 'fail-high';
}

export interface ReceiverReading {
  /** Value the receiver displays, or null if it rejects the signal as bad. */
  pv: number | null;
  status: SignalStatus | 'accepted';
  /** True when the receiver *knows* something is wrong. */
  alarm: boolean;
}

/**
 * What a PLC/DCS analog input concludes from a current.
 * A 0–20 mA input has no way to detect faults: 0 mA is a valid reading.
 */
export function receiverInterpret(ma: number, range: Range, standard: SignalStandard): ReceiverReading {
  if (standard === '0-20') {
    return { pv: maToPv(clamp(ma, 0, 20), range, '0-20'), status: 'accepted', alarm: false };
  }
  const status = classifyNE43(ma);
  const bad = status === 'open-loop' || status === 'fail-low' || status === 'fail-high' || status === 'indeterminate';
  return {
    pv: bad ? null : maToPv(ma, range, '4-20'),
    status,
    alarm: bad,
  };
}

/* ------------------------------------------------------------------ */
/* Loop electrics                                                      */
/* ------------------------------------------------------------------ */

/** Voltage across a receiver's sense resistor (V = I·R). 250 Ω turns 4–20 mA into 1–5 V. */
export function senseVoltage(ma: number, ohms = 250): number {
  return (ma / 1000) * ohms;
}

export interface LoopBudget {
  /** Voltage left at the transmitter terminals at the given current. */
  terminalVolts: number;
  /** Is that enough for the transmitter to work? */
  ok: boolean;
  /** Largest total loop resistance that still works at `designMa`. */
  maxLoadOhms: number;
}

/**
 * Two-wire loop voltage budget:
 *   V_terminal = V_supply − I · (R_load + R_wires)
 * The transmitter needs at least `minVolts` (its lift-off voltage) to operate.
 * Design check is done at 20.5–22 mA, because the transmitter must still be able to
 * drive its *maximum* output current, not just 20 mA.
 */
export function loopBudget(opts: {
  supplyVolts: number;
  loadOhms: number;
  wireOhms?: number;
  ma: number;
  minVolts: number;
  designMa?: number;
}): LoopBudget {
  const { supplyVolts, loadOhms, wireOhms = 0, ma, minVolts, designMa = 22 } = opts;
  const terminalVolts = supplyVolts - (ma / 1000) * (loadOhms + wireOhms);
  const maxLoadOhms = Math.max(0, (supplyVolts - minVolts) / (designMa / 1000));
  return { terminalVolts, ok: terminalVolts >= minVolts, maxLoadOhms };
}

/* ------------------------------------------------------------------ */

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

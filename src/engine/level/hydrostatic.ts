/**
 * Hydrostatic (DP) level measurement.
 * Pressure at the bottom tap = ρ·g·h (+ vapour space pressure in a closed tank).
 * Units: metres, kg/m³, mbar.
 */
import { G } from '../pressure/units';

const mbar = (rho: number, h: number) => (rho * G * h) / 100;

export type LegType = 'open' | 'dry' | 'wet';

export interface TankSetup {
  legType: LegType;
  /** Process liquid density, kg/m³. */
  rho: number;
  /** Distance from the HI (bottom) tap to the 0 % level, m. */
  zeroAboveTap: number;
  /** Measuring span (0–100 % level), m. */
  span: number;
  /** Transmitter mounted this far below the HI tap, m (adds a fixed column on HI side). */
  txBelowTap: number;
  /** Wet leg: distance between taps, m, and fill density. */
  tapSpacing: number;
  legRho: number;
  /** Vapour space pressure, mbar(g) (closed tanks). */
  vapourMbar: number;
}

/** DP (HI − LO) the transmitter sees for a level above the HI tap. */
export function dpAtLevel(s: TankSetup, levelAboveTap: number, actualRho = s.rho): number {
  // HI side: liquid above the tap, plus the liquid-filled impulse line down to the transmitter.
  const hiLiquid = mbar(actualRho, Math.max(levelAboveTap, 0)) + mbar(actualRho, s.txBelowTap);
  switch (s.legType) {
    case 'open':
      return hiLiquid; // LO side vented to atmosphere
    case 'dry':
      // Closed tank, LO side connected to the vapour space by a gas-filled (dry) leg:
      // the vapour pressure acts on both sides and cancels.
      return s.vapourMbar + hiLiquid - s.vapourMbar;
    case 'wet':
      // LO leg filled with liquid from the top tap down to the transmitter.
      return s.vapourMbar + hiLiquid - (s.vapourMbar + mbar(s.legRho, s.tapSpacing + s.txBelowTap));
  }
}

/** Calibrated range (LRV, URV) in mbar for the configured level span. */
export function calibrationRange(s: TankSetup): { lrv: number; urv: number } {
  return {
    lrv: dpAtLevel(s, s.zeroAboveTap),
    urv: dpAtLevel(s, s.zeroAboveTap + s.span),
  };
}

/** Level (% of span) the system will display for a given DP. */
export function indicatedPercent(s: TankSetup, dp: number): number {
  const { lrv, urv } = calibrationRange(s);
  return ((dp - lrv) / (urv - lrv)) * 100;
}

/** Simple level from pressure: h = P / (ρ g). */
export function levelFromPressure(pMbar: number, rho: number): number {
  return (pMbar * 100) / (rho * G);
}

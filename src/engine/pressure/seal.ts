/**
 * Diaphragm seals and capillaries.
 * A filled capillary is a liquid column: it adds (or subtracts) ρ_fill·g·h at the transmitter.
 */
import { G } from './units';

export interface FillFluid {
  name: string;
  /** Density at 20 °C, kg/m³. */
  rho20: number;
  /** Volumetric expansion coefficient, 1/°C. */
  beta: number;
  /** Usable temperature range, °C. */
  range: [number, number];
}

/** Typical values — always use the seal vendor's data for a real design. */
export const FILL_FLUIDS: FillFluid[] = [
  { name: 'Silicone oil (general)', rho20: 934, beta: 0.00104, range: [-40, 315] },
  { name: 'Silicone oil (high temp)', rho20: 1070, beta: 0.00075, range: [-10, 400] },
  { name: 'Halocarbon (oxygen/chlorine)', rho20: 1850, beta: 0.00086, range: [-40, 150] },
  { name: 'Glycerin/water (food)', rho20: 1130, beta: 0.0005, range: [-10, 100] },
];

/** Fill density at temperature T. */
export function fillDensity(f: FillFluid, tC: number): number {
  return f.rho20 / (1 + f.beta * (tC - 20));
}

/** Pressure of a liquid column of height h (m), in mbar. Positive h = seal above transmitter. */
export function columnMbar(rho: number, hM: number): number {
  return (rho * G * hM) / 100;
}

/**
 * Single seal on a gauge pressure transmitter.
 * Seal is `hSealAboveTx` metres above the transmitter: the fill column pushes the reading UP.
 */
export function singleSealReadingMbar(processMbar: number, f: FillFluid, hSealAboveTx: number, ambientC: number): number {
  return processMbar + columnMbar(fillDensity(f, ambientC), hSealAboveTx);
}

/**
 * Two seals on a DP level transmitter (closed tank).
 * HI seal at the bottom tap, LO seal at the top tap, H = vertical distance between seals.
 * Whatever the transmitter height, the fill columns add −ρ_fill·g·H to the DP.
 */
export function twoSealDpMbar(opts: {
  levelAboveHiTapM: number;
  processRho: number;
  fill: FillFluid;
  sealSpacingM: number;
  txBelowHiSealM: number;
  ambientC: number;
}): number {
  const { levelAboveHiTapM, processRho, fill, sealSpacingM, txBelowHiSealM, ambientC } = opts;
  const rhoF = fillDensity(fill, ambientC);
  const hiSide = columnMbar(processRho, levelAboveHiTapM) + columnMbar(rhoF, txBelowHiSealM);
  const loSide = columnMbar(rhoF, txBelowHiSealM + sealSpacingM);
  return hiSide - loSide;
}

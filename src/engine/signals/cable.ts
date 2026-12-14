/**
 * Field cable resistance for a 2-wire loop.
 * R = ρ · L / A for each conductor; a loop has two conductors (out and back).
 */

/** Resistivity of copper at 20 °C, Ω·mm²/m. */
export const COPPER_RHO = 0.017_24;

/** Common instrument cable sizes (mm²). */
export const CABLE_SIZES = [0.5, 0.75, 1.0, 1.5, 2.5] as const;

/** Round-trip resistance of a 2-core cable of given one-way length. */
export function loopCableOhms(lengthM: number, areaMm2: number, rho = COPPER_RHO): number {
  return (2 * rho * lengthM) / areaMm2;
}

/** Longest cable (one-way, metres) that still leaves `minVolts` at the transmitter at `designMa`. */
export function maxCableLength(opts: {
  supplyVolts: number;
  loadOhms: number;
  minVolts: number;
  areaMm2: number;
  designMa?: number;
  barrierOhms?: number;
}): number {
  const { supplyVolts, loadOhms, minVolts, areaMm2, designMa = 22, barrierOhms = 0 } = opts;
  const totalAllowed = (supplyVolts - minVolts) / (designMa / 1000);
  const forCable = totalAllowed - loadOhms - barrierOhms;
  if (forCable <= 0) return 0;
  return (forCable * areaMm2) / (2 * COPPER_RHO);
}

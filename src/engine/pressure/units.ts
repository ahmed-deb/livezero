/**
 * Pressure units. Everything converts through pascal (Pa).
 * Water-column units use the conventional value g = 9.80665 m/s², water at 4 °C (1000 kg/m³).
 */

export const PA_PER = {
  Pa: 1,
  kPa: 1_000,
  MPa: 1_000_000,
  mbar: 100,
  bar: 100_000,
  psi: 6_894.757_293,
  'kg/cm²': 98_066.5,
  mmH2O: 9.806_65,
  inH2O: 249.088_9, // 25.4 mm × 9.80665 Pa/mm
  mmHg: 133.322_4,
  atm: 101_325,
} as const;

export type PressureUnit = keyof typeof PA_PER;

export const UNITS = Object.keys(PA_PER) as PressureUnit[];

/** Convert a value between any two pressure units. */
export function convert(value: number, from: PressureUnit, to: PressureUnit): number {
  return (value * PA_PER[from]) / PA_PER[to];
}

/** Standard atmosphere at sea level, in bar. */
export const STD_ATM_BAR = 1.013_25;

export const G = 9.806_65;

/** Hydrostatic pressure of a liquid column: p = ρ·g·h, returned in bar. */
export function hydrostaticBar(heightM: number, densityKgM3 = 1000): number {
  return (densityKgM3 * G * heightM) / 100_000;
}

/**
 * Approximate atmospheric pressure at an altitude (ISA troposphere model), in bar(a).
 * Good enough to show why gauge readings change between Basra and a mountain site.
 */
export function atmosphereAtAltitudeBar(altitudeM: number): number {
  return STD_ATM_BAR * Math.pow(1 - 2.255_77e-5 * altitudeM, 5.255_88);
}

/**
 * Thermocouples — NIST ITS-90 reference functions (emf in mV, t in °C, reference junction at 0 °C).
 */

export type TcType = 'K' | 'J';

const K_NEG = [0, 0.39450128025e-1, 0.236223735980e-4, -0.328589067840e-6, -0.499048287770e-8, -0.675090591730e-10, -0.574103274280e-12, -0.310888728940e-14, -0.104516093650e-16, -0.198892668780e-19, -0.163226974860e-22];
const K_POS = [-0.176004136860e-1, 0.389212049750e-1, 0.185587700320e-4, -0.994575928740e-7, 0.318409457190e-9, -0.560728448890e-12, 0.560750590590e-15, -0.320207200030e-18, 0.971511471520e-22, -0.121047212750e-25];
const K_EXP = { a0: 0.1185976, a1: -0.1183432e-3, a2: 0.1269686e3 };

const J_LOW = [0, 0.503811878150e-1, 0.304758369300e-4, -0.856810657200e-7, 0.132281952950e-9, -0.170529583370e-12, 0.209480906970e-15, -0.125383953360e-18, 0.156317256970e-22];

export const TC_RANGE: Record<TcType, [number, number]> = { K: [-270, 1372], J: [-210, 760] };

const poly = (c: number[], t: number) => c.reduceRight((acc, ci) => acc * t + ci, 0);

/** Thermoelectric emf (mV) for a junction at t °C relative to 0 °C. */
export function emf(type: TcType, tC: number): number {
  if (type === 'K') {
    if (tC < 0) return poly(K_NEG, tC);
    return poly(K_POS, tC) + K_EXP.a0 * Math.exp(K_EXP.a1 * (tC - K_EXP.a2) ** 2);
  }
  return poly(J_LOW, tC);
}

/** Inverse: temperature (°C) that produces a given emf (mV), by bisection over the valid range. */
export function temperatureFromEmf(type: TcType, mV: number): number {
  let [lo, hi] = TC_RANGE[type];
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (emf(type, mid) < mV) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Seebeck coefficient (µV/°C) near a temperature. */
export function seebeck(type: TcType, tC: number): number {
  return ((emf(type, tC + 0.5) - emf(type, tC - 0.5)) / 1) * 1000;
}

export type ExtensionWire = 'tc' | 'copper';

/**
 * What a thermocouple transmitter in a panel reads.
 *  - Hot junction at `hotC`.
 *  - Thermocouple (or extension) wire runs to wherever the copper starts: that point is the real cold junction.
 *  - The transmitter measures its own terminal temperature `panelC` and compensates for that.
 */
export function tcReading(opts: {
  type: TcType;
  hotC: number;
  headC: number;
  panelC: number;
  extension: ExtensionWire;
  cjc: boolean;
}): { mV: number; reading: number; realColdJunctionC: number } {
  const { type, hotC, headC, panelC, extension, cjc } = opts;
  const realCj = extension === 'tc' ? panelC : headC;
  const mV = emf(type, hotC) - emf(type, realCj);
  const comp = cjc ? emf(type, panelC) : 0;
  return { mV, reading: temperatureFromEmf(type, mV + comp), realColdJunctionC: realCj };
}

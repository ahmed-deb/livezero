/**
 * Time-of-flight level: radar (microwaves) and ultrasonic (sound).
 *   distance = c · t / 2      level = reference height − distance
 */

export const C_LIGHT = 299_792_458; // m/s in vacuum

/** Speed of sound in air at T °C (dry air). */
export function soundSpeed(tC: number): number {
  return 331.3 * Math.sqrt(1 + tC / 273.15);
}

/** Microwave speed in a vapour space with relative permittivity εr. */
export function radarSpeed(epsR = 1.0): number {
  return C_LIGHT / Math.sqrt(epsR);
}

export function echoTime(distanceM: number, speed: number): number {
  return (2 * distanceM) / speed;
}

export function distanceFromTime(t: number, speed: number): number {
  return (speed * t) / 2;
}

export type Tech = 'radar' | 'ultrasonic';

/**
 * Level reported by a gauge that assumes a speed, while the real speed may differ.
 * Ultrasonic gauges compensate with a built-in temperature sensor, which measures the
 * temperature at the sensor head, not necessarily the average in the vapour space.
 */
export function reportedLevel(opts: {
  tech: Tech;
  tankHeight: number;
  trueLevel: number;
  vapourC: number;
  sensorC: number;
  tempCompensation: boolean;
  vapourEpsR?: number;
}): { distance: number; reported: number; echoTimeS: number } {
  const { tech, tankHeight, trueLevel, vapourC, sensorC, tempCompensation, vapourEpsR = 1 } = opts;
  const d = tankHeight - trueLevel;
  const realSpeed = tech === 'radar' ? radarSpeed(vapourEpsR) : soundSpeed(vapourC);
  const assumedSpeed = tech === 'radar' ? C_LIGHT : soundSpeed(tempCompensation ? sensorC : 20);
  const t = echoTime(d, realSpeed);
  const dMeas = distanceFromTime(t, assumedSpeed);
  return { distance: dMeas, reported: tankHeight - dMeas, echoTimeS: t };
}

/** Minimum distance the gauge can measure (near the antenna/transducer). */
export const BLOCKING_DISTANCE = { radar: 0.15, ultrasonic: 0.35 } as const;

/**
 * Turbine and Coriolis flowmeters (teaching models).
 */

/* ---------------- Turbine ---------------- */

/** Pulse frequency (Hz) for a volumetric flow (m³/h) and K-factor (pulses per litre). */
export function turbineFrequency(qM3h: number, kPulsesPerL: number): number {
  return (qM3h * 1000 * kPulsesPerL) / 3600;
}

/** Flow (m³/h) from pulse frequency. */
export function turbineFlow(freqHz: number, kPulsesPerL: number): number {
  return (freqHz * 3600) / (kPulsesPerL * 1000);
}

/**
 * Real turbine K-factor varies at low flow (bearing friction, viscosity).
 * Returns the K-factor the meter actually produces at a fraction of its max flow,
 * relative to the nominal (calibrated) value. Linear range ≈ 10–100 %.
 */
export function turbineKFactorShape(flowFraction: number): number {
  const f = Math.max(flowFraction, 0.001);
  if (f < 0.03) return 0; // rotor stalls
  const lowDrop = -0.08 * Math.exp(-(f - 0.03) / 0.04); // under-reads near stall
  const hump = 0.006 * Math.exp(-(((f - 0.12) / 0.06) ** 2)); // small hump typical of turbines
  return 1 + lowDrop + hump;
}

/* ---------------- Coriolis ---------------- */

/**
 * Time lag (µs) between the inlet and outlet pick-offs. Proportional to mass flow.
 * k is the meter's flow calibration factor (µs per kg/s).
 */
export function coriolisTimeLag(massFlowKgS: number, kUsPerKgS: number): number {
  return massFlowKgS * kUsPerKgS;
}

/**
 * Tube natural frequency (Hz) for a fluid density: heavier fluid → lower frequency.
 * f = f0 · √( m_tube / (m_tube + ρ · V) )
 */
export function coriolisFrequency(rho: number, f0 = 120, tubeMassKg = 2.0, tubeVolumeL = 1.0): number {
  return f0 * Math.sqrt(tubeMassKg / (tubeMassKg + (rho * tubeVolumeL) / 1000));
}

/** Inverse: density from measured tube frequency. */
export function coriolisDensity(fHz: number, f0 = 120, tubeMassKg = 2.0, tubeVolumeL = 1.0): number {
  return ((tubeMassKg * ((f0 / fHz) ** 2 - 1)) / tubeVolumeL) * 1000;
}

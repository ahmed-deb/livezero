/**
 * Pressure switch with deadband, and a pulsation damper (first-order filter).
 */

export type SwitchAction = 'high' | 'low';

export interface SwitchConfig {
  setpoint: number;
  /** Deadband (reset difference), same units. Reset happens at setpoint ∓ deadband. */
  deadband: number;
  action: SwitchAction;
}

/** One update of the switch. Returns the new tripped state. */
export function switchStep(tripped: boolean, p: number, cfg: SwitchConfig): boolean {
  if (cfg.action === 'high') {
    if (!tripped && p >= cfg.setpoint) return true;
    if (tripped && p <= cfg.setpoint - cfg.deadband) return false;
  } else {
    if (!tripped && p <= cfg.setpoint) return true;
    if (tripped && p >= cfg.setpoint + cfg.deadband) return false;
  }
  return tripped;
}

/** First-order filter (damper/snubber): y += (x − y)·dt/τ. τ = 0 means no damping. */
export function damperStep(y: number, x: number, dt: number, tau: number): number {
  if (tau <= 0) return x;
  const a = Math.min(1, dt / tau);
  return y + (x - y) * a;
}

/** Amplitude of a sine of frequency f passing through a first-order filter with time constant τ. */
export function damperAttenuation(freqHz: number, tau: number): number {
  const w = 2 * Math.PI * freqHz;
  return 1 / Math.sqrt(1 + (w * tau) ** 2);
}

/** Simulate a pulsating pressure through a damper into a switch; returns samples and the number of trips. */
export function simulateSwitch(opts: {
  mean: number;
  amplitude: number;
  freqHz: number;
  tau: number;
  cfg: SwitchConfig;
  seconds: number;
  dt?: number;
}) {
  const { mean, amplitude, freqHz, tau, cfg, seconds, dt = 0.005 } = opts;
  let y = mean;
  let tripped = false;
  let trips = 0;
  const raw: [number, number][] = [];
  const damped: [number, number][] = [];
  const state: [number, number][] = [];
  for (let t = 0; t <= seconds; t += dt) {
    const x = mean + amplitude * Math.sin(2 * Math.PI * freqHz * t);
    y = damperStep(y, x, dt, tau);
    const next = switchStep(tripped, y, cfg);
    if (next && !tripped) trips++;
    tripped = next;
    raw.push([t, x]);
    damped.push([t, y]);
    state.push([t, tripped ? 1 : 0]);
  }
  return { raw, damped, state, trips };
}

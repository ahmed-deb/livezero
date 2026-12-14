/**
 * 5-valve manifold for a DP transmitter, modelled as a small pressure network.
 *
 *      process HI ──[blockHi]── cell HI ──[eqHi]──┐
 *                                                  M ──[vent]── atmosphere
 *      process LO ──[blockLo]── cell LO ──[eqLo]──┘
 *
 * Every open valve joins two nodes. Each connected group of nodes settles to one
 * pressure. A group with no source keeps whatever pressure was trapped in it.
 */

export type Valve = 'blockHi' | 'blockLo' | 'eqHi' | 'eqLo' | 'vent';
export type ValveState = Record<Valve, boolean>; // true = open

type Node = 'procHi' | 'procLo' | 'cellHi' | 'cellLo' | 'mid' | 'atm';

const EDGES: Record<Valve, [Node, Node]> = {
  blockHi: ['procHi', 'cellHi'],
  blockLo: ['procLo', 'cellLo'],
  eqHi: ['cellHi', 'mid'],
  eqLo: ['cellLo', 'mid'],
  vent: ['mid', 'atm'],
};

/** Pressures inside the manifold, gauge bar. */
export interface ManifoldPressures {
  cellHi: number;
  cellLo: number;
  mid: number;
}

export interface Process {
  hiBar: number; // gauge
  loBar: number; // gauge
}

export type Hazard =
  | 'venting-process' //   process connected to atmosphere through the vent
  | 'process-bypass' //    HI and LO process connected through the manifold
  | 'one-sided-overpressure'; // DP across the cell beyond its limit

export interface ManifoldResult {
  pressures: ManifoldPressures;
  dp: number; // cellHi − cellLo, bar
  hazards: Hazard[];
}

export const ALL_CLOSED: ValveState = { blockHi: false, blockLo: false, eqHi: false, eqLo: false, vent: false };

/** Fully isolated and vented: the safe state for removing the transmitter. */
export const ISOLATED_VENTED: ValveState = { blockHi: false, blockLo: false, eqHi: true, eqLo: true, vent: true };

/** Normal operation. */
export const IN_SERVICE: ValveState = { blockHi: true, blockLo: true, eqHi: false, eqLo: false, vent: false };

/**
 * Settle the network for a valve state.
 * @param prev       pressures before this change (used for trapped volumes)
 * @param dpLimitBar largest DP the cell may see without risk (one-sided overpressure)
 */
export function solveManifold(valves: ValveState, process: Process, prev: ManifoldPressures, dpLimitBar: number): ManifoldResult {
  // Union-find over nodes joined by open valves.
  const parent = new Map<Node, Node>();
  const nodes: Node[] = ['procHi', 'procLo', 'cellHi', 'cellLo', 'mid', 'atm'];
  nodes.forEach((n) => parent.set(n, n));
  const find = (n: Node): Node => {
    let r = n;
    while (parent.get(r) !== r) r = parent.get(r)!;
    return r;
  };
  for (const v of Object.keys(EDGES) as Valve[]) {
    if (valves[v]) {
      const [a, b] = EDGES[v];
      parent.set(find(a), find(b));
    }
  }

  const sameGroup = (a: Node, b: Node) => find(a) === find(b);
  const hazards: Hazard[] = [];
  if (sameGroup('procHi', 'atm') || sameGroup('procLo', 'atm')) hazards.push('venting-process');
  if (sameGroup('procHi', 'procLo')) hazards.push('process-bypass');

  // Pressure of the group a node belongs to.
  const groupPressure = (n: Node): number | null => {
    const hasHi = sameGroup(n, 'procHi');
    const hasLo = sameGroup(n, 'procLo');
    const hasAtm = sameGroup(n, 'atm');
    if (hasAtm && !hasHi && !hasLo) return 0;
    if (hasAtm) {
      // Process blowing to atmosphere through the vent: pressure drops along the path.
      // Treat the manifold as somewhere between, closer to atmosphere.
      const src = hasHi ? process.hiBar : process.loBar;
      return src * 0.3;
    }
    if (hasHi && hasLo) return (process.hiBar + process.loBar) / 2; // bypass flow, roughly mid
    if (hasHi) return process.hiBar;
    if (hasLo) return process.loBar;
    return null; // isolated: keep trapped pressure
  };

  // Trapped groups mix what was trapped in them before, weighted by chamber volume.
  const VOLUME: Record<keyof ManifoldPressures, number> = { cellHi: 3, cellLo: 3, mid: 1 };
  const internal: (keyof ManifoldPressures)[] = ['cellHi', 'cellLo', 'mid'];
  const next: ManifoldPressures = { ...prev };
  const done = new Set<Node>();
  for (const n of internal) {
    const root = find(n);
    if (done.has(root)) continue;
    done.add(root);
    const members = internal.filter((m) => find(m) === root);
    const p = groupPressure(n);
    const vol = members.reduce((s, m) => s + VOLUME[m], 0);
    const value = p ?? members.reduce((s, m) => s + prev[m] * VOLUME[m], 0) / vol;
    members.forEach((m) => (next[m] = value));
  }

  const dp = next.cellHi - next.cellLo;
  if (Math.abs(dp) > dpLimitBar) hazards.push('one-sided-overpressure');

  return { pressures: next, dp, hazards };
}

/* ------------------------------------------------------------------ */
/* Procedures: used by the lab to check the learner's sequence         */
/* ------------------------------------------------------------------ */

export interface Step {
  valve: Valve;
  open: boolean;
  why: string;
}

/**
 * Starts from ISOLATED_VENTED (both equalizers already open, vent open).
 * Before step 1 the technician confirms the equalizers really are open.
 */
export const PUT_IN_SERVICE: Step[] = [
  { valve: 'vent', open: false, why: 'Vent closed first, so no process can escape to atmosphere. The equalizers are already open, joining both chambers.' },
  { valve: 'blockHi', open: true, why: 'Open the HI block slowly. Pressure reaches BOTH chambers through the open equalizers, so DP stays 0.' },
  { valve: 'eqHi', open: false, why: 'Close the HI equalizer. The equalizers must be closed before the LO block opens, or process would flow from HI to LO through the manifold.' },
  { valve: 'eqLo', open: false, why: 'Both equalizers closed: the chambers are now separate and the cell is ready to measure a difference.' },
  { valve: 'blockLo', open: true, why: 'Open the LO block. The transmitter now measures the real DP.' },
];

export const TAKE_OUT_OF_SERVICE: Step[] = [
  { valve: 'blockLo', open: false, why: 'Close the LO block. Pressure stays trapped on the LO side.' },
  { valve: 'blockHi', open: false, why: 'Close the HI block. The transmitter is now isolated from the process.' },
  { valve: 'eqHi', open: true, why: 'Open the equalizers to balance the trapped pressures.' },
  { valve: 'eqLo', open: true, why: 'Both chambers now share one trapped pressure: DP = 0.' },
  { valve: 'vent', open: true, why: 'Open the vent to release the trapped pressure. The transmitter can now be removed safely.' },
];

export const ZERO_CHECK: Step[] = [
  { valve: 'blockLo', open: false, why: 'Close the LO block first.' },
  { valve: 'eqHi', open: true, why: 'Open the HI equalizer…' },
  { valve: 'eqLo', open: true, why: '…and the LO equalizer. Both chambers now see HI pressure: DP = 0 at full static pressure. Read the zero.' },
];

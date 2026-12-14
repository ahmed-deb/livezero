import { describe, expect, it } from 'vitest';
import { atmosphereAtAltitudeBar, convert, hydrostaticBar } from '@/engine/pressure/units';
import { absoluteFromGauge, differential, gaugeFromAbsolute, vacuumBar } from '@/engine/pressure/references';
import {
  ALL_CLOSED,
  IN_SERVICE,
  ISOLATED_VENTED,
  PUT_IN_SERVICE,
  TAKE_OUT_OF_SERVICE,
  solveManifold,
  type ManifoldPressures,
  type ValveState,
} from '@/engine/pressure/manifold';
import {
  FIVE_POINT,
  hysteresisPct,
  output,
  randomTransmitter,
  runPoint,
  spanTrim,
  zeroTrim,
  type Transmitter,
} from '@/engine/pressure/calibration';

describe('units', () => {
  it('converts the common field units', () => {
    expect(convert(1, 'bar', 'kPa')).toBeCloseTo(100);
    expect(convert(1, 'bar', 'psi')).toBeCloseTo(14.5038, 3);
    expect(convert(1, 'kg/cm²', 'bar')).toBeCloseTo(0.980665, 6);
    expect(convert(1, 'atm', 'bar')).toBeCloseTo(1.01325, 6);
    expect(convert(1, 'inH2O', 'mbar')).toBeCloseTo(2.4909, 3);
    expect(convert(10_000, 'mmH2O', 'bar')).toBeCloseTo(0.980665, 6);
  });

  it('round-trips', () => {
    expect(convert(convert(3.7, 'psi', 'mmHg'), 'mmHg', 'psi')).toBeCloseTo(3.7, 10);
  });

  it('10 m of water ≈ 0.98 bar', () => {
    expect(hydrostaticBar(10)).toBeCloseTo(0.980665, 6);
  });

  it('atmosphere drops with altitude', () => {
    expect(atmosphereAtAltitudeBar(0)).toBeCloseTo(1.01325, 5);
    expect(atmosphereAtAltitudeBar(1000)).toBeCloseTo(0.8988, 3);
  });
});

describe('pressure references', () => {
  it('gauge = absolute − atmosphere', () => {
    expect(gaugeFromAbsolute(3.013, 1.013)).toBeCloseTo(2);
    expect(absoluteFromGauge(2, 1.013)).toBeCloseTo(3.013);
  });
  it('vacuum shows as negative gauge', () => {
    expect(gaugeFromAbsolute(0.2, 1.0)).toBeCloseTo(-0.8);
    expect(vacuumBar(0.2, 1.0)).toBeCloseTo(0.8);
    expect(vacuumBar(2, 1.0)).toBe(0);
  });
  it('differential', () => {
    expect(differential(10.25, 10)).toBeCloseTo(0.25);
  });
});

describe('5-valve manifold', () => {
  const proc = { hiBar: 20.25, loBar: 20 }; // 20 bar static, 250 mbar DP
  const zero: ManifoldPressures = { cellHi: 0, cellLo: 0, mid: 0 };
  const LIMIT = 1;

  it('in service measures the process DP', () => {
    const r = solveManifold(IN_SERVICE, proc, zero, LIMIT);
    expect(r.dp).toBeCloseTo(0.25);
    expect(r.hazards).toEqual([]);
  });

  it('isolated and vented reads zero everywhere', () => {
    const r = solveManifold(ISOLATED_VENTED, proc, { cellHi: 20, cellLo: 20, mid: 20 }, LIMIT);
    expect(r.pressures).toEqual({ cellHi: 0, cellLo: 0, mid: 0 });
    expect(r.hazards).toEqual([]);
  });

  it('opening the HI block alone causes one-sided overpressure', () => {
    const v: ValveState = { ...ALL_CLOSED, blockHi: true };
    const r = solveManifold(v, proc, zero, LIMIT);
    expect(r.dp).toBeCloseTo(20.25);
    expect(r.hazards).toContain('one-sided-overpressure');
  });

  it('detects venting process to atmosphere', () => {
    const v: ValveState = { ...ALL_CLOSED, blockHi: true, eqHi: true, vent: true };
    expect(solveManifold(v, proc, zero, LIMIT).hazards).toContain('venting-process');
  });

  it('detects process bypass through the equalizers', () => {
    const v: ValveState = { ...IN_SERVICE, eqHi: true, eqLo: true };
    const r = solveManifold(v, proc, zero, LIMIT);
    expect(r.hazards).toContain('process-bypass');
    expect(r.dp).toBeCloseTo(0);
  });

  it('keeps trapped pressure in an isolated volume', () => {
    const r = solveManifold(ALL_CLOSED, proc, { cellHi: 20.25, cellLo: 20, mid: 0 }, LIMIT);
    expect(r.pressures.cellHi).toBeCloseTo(20.25);
    expect(r.pressures.cellLo).toBeCloseTo(20);
  });

  const runSteps = (start: ValveState, startP: ManifoldPressures, steps: typeof PUT_IN_SERVICE) => {
    let v = { ...start };
    let p = startP;
    for (const s of steps) {
      v = { ...v, [s.valve]: s.open };
      const r = solveManifold(v, proc, p, LIMIT);
      expect(r.hazards, `after ${s.valve} ${s.open ? 'open' : 'close'}`).toEqual([]);
      p = r.pressures;
    }
    return { v, p };
  };

  it('the put-in-service procedure never creates a hazard and ends in service', () => {
    const { v, p } = runSteps(ISOLATED_VENTED, zero, PUT_IN_SERVICE);
    expect(v).toEqual(IN_SERVICE);
    expect(p.cellHi - p.cellLo).toBeCloseTo(0.25);
  });

  it('the take-out-of-service procedure never creates a hazard and ends vented', () => {
    // Start from a transmitter that was put in service properly (middle chamber holds process pressure).
    const inService = runSteps(ISOLATED_VENTED, zero, PUT_IN_SERVICE);
    const { v, p } = runSteps(inService.v, inService.p, TAKE_OUT_OF_SERVICE);
    expect(v).toEqual(ISOLATED_VENTED);
    expect(p).toEqual({ cellHi: 0, cellLo: 0, mid: 0 });
  });
});

describe('calibration', () => {
  const perfect: Transmitter = {
    lrv: 0,
    urv: 10,
    zeroErrMa: 0,
    spanErr: 0,
    hysteresisMa: 0,
    trim: { offsetMa: 0, gain: 1 },
  };

  it('a perfect transmitter passes every point with zero error', () => {
    for (const p of FIVE_POINT) {
      const r = runPoint(perfect, p.pct, p.dir, 0.25);
      expect(r.errorPct).toBeCloseTo(0, 10);
      expect(r.pass).toBe(true);
    }
  });

  it('a zero error shows as the same error at every point', () => {
    const t = { ...perfect, zeroErrMa: 0.08 }; // 0.5 % of span
    expect(runPoint(t, 0, 'up', 0.25).errorPct).toBeCloseTo(0.5);
    expect(runPoint(t, 100, 'up', 0.25).errorPct).toBeCloseTo(0.5);
  });

  it('a span error grows with the reading', () => {
    const t = { ...perfect, spanErr: -0.01 };
    expect(runPoint(t, 0, 'up', 0.25).errorPct).toBeCloseTo(0);
    expect(runPoint(t, 50, 'up', 0.25).errorPct).toBeCloseTo(-0.5);
    expect(runPoint(t, 100, 'up', 0.25).errorPct).toBeCloseTo(-1);
  });

  it('zero trim then span trim removes zero and span error', () => {
    const t = spanTrim(zeroTrim({ ...perfect, zeroErrMa: 0.1, spanErr: 0.012 }));
    expect(output(t, 0, 'up')).toBeCloseTo(4, 10);
    expect(output(t, 5, 'up')).toBeCloseTo(12, 10);
    expect(output(t, 10, 'up')).toBeCloseTo(20, 10);
  });

  it('hysteresis cannot be trimmed away, and is measured from up/down pairs', () => {
    const t = spanTrim(zeroTrim({ ...perfect, hysteresisMa: 0.016 })); // 0.1 % of span
    const pts = FIVE_POINT.map((p) => runPoint(t, p.pct, p.dir, 0.25));
    expect(hysteresisPct(pts)).toBeCloseTo(0.1, 6);
  });

  it('random transmitters fail as-found but pass after trimming', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const t = randomTransmitter(seed);
      const asFound = FIVE_POINT.map((p) => runPoint(t, p.pct, p.dir, 0.25));
      expect(asFound.some((p) => !p.pass)).toBe(true);
      const fixed = spanTrim(zeroTrim(t));
      const asLeft = FIVE_POINT.map((p) => runPoint(fixed, p.pct, p.dir, 0.25));
      expect(asLeft.every((p) => p.pass)).toBe(true);
    }
  });
});

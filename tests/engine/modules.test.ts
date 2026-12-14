import { describe, expect, it } from 'vitest';
import { loopCableOhms, maxCableLength } from '@/engine/signals/cable';
import { decodeTag } from '@/engine/drawings/isa';
import { FILL_FLUIDS, columnMbar, fillDensity, twoSealDpMbar } from '@/engine/pressure/seal';
import { damperAttenuation, simulateSwitch, switchStep } from '@/engine/pressure/switch';
import { measuredResistance, rtdResistance, rtdTemperature } from '@/engine/temperature/rtd';
import { emf, tcReading, temperatureFromEmf } from '@/engine/temperature/thermocouple';
import { firstOrderStep, timeToFraction, twoLagStep } from '@/engine/temperature/response';
import { regime, reynolds, velocity } from '@/engine/flow/reynolds';
import { dpForFlow, massFlow, orificeC, permanentLoss, transmitterPercent, type MeterSpec } from '@/engine/flow/orifice';
import { coriolisDensity, coriolisFrequency, turbineFlow, turbineFrequency } from '@/engine/flow/meters';
import { calibrationRange, dpAtLevel, indicatedPercent, type TankSetup } from '@/engine/level/hydrostatic';
import { reportedLevel, soundSpeed } from '@/engine/level/tof';
import { inherent, installed } from '@/engine/valves/characteristics';
import { chokedDp, kv, selectValve, sizeLiquid, travelForCv } from '@/engine/valves/sizing';
import { analyse, waterVapourPressure } from '@/engine/valves/cavitation';
import { buildCmd1Response, buildRequest, byteToBits, bytesToFloat, checksum, floatToBytes, fskWaveform, averageMa, verify } from '@/engine/hart/hart';

describe('cable', () => {
  it('1 km of 1 mm² copper loop ≈ 34.5 Ω', () => {
    expect(loopCableOhms(1000, 1)).toBeCloseTo(34.48, 1);
  });
  it('max cable length', () => {
    // (24 − 12)/0.022 = 545.5 Ω; minus 250 Ω → 295.5 Ω; 295.5 · 1 / (2 · 0.01724) ≈ 8.57 km
    expect(maxCableLength({ supplyVolts: 24, loadOhms: 250, minVolts: 12, areaMm2: 1 })).toBeCloseTo(8569, -1);
    expect(maxCableLength({ supplyVolts: 15, loadOhms: 250, minVolts: 12, areaMm2: 1 })).toBe(0);
  });
});

describe('ISA tags', () => {
  it.each([
    ['FT-101', 'Flow transmitter, loop 101'],
    ['PDIC 205', 'Differential pressure indicator, controller, loop 205'],
    ['LSHH-301', 'Level high-high switch, loop 301'],
    ['TE-12', 'Temperature primary element, loop 12'],
    ['PSV-401', 'Pressure safety valve, loop 401'],
    ['FQI-7', 'Totalize flow indicator, loop 7'],
    ['LAL-55', 'Level low alarm, loop 55'],
    ['FY-101', 'Flow relay, loop 101'],
  ])('%s', (tag, sentence) => {
    const d = decodeTag(tag);
    expect(d.ok).toBe(true);
    expect(d.sentence).toBe(sentence);
  });
  it('PS-10 is a pressure switch, not "pressure safety"', () => {
    const d = decodeTag('PS-10');
    expect(d.parts[1]).toMatchObject({ letter: 'S', role: 'function' });
  });
  it('rejects bad tags', () => {
    expect(decodeTag('hello').ok).toBe(false);
    expect(decodeTag('1FT').ok).toBe(false);
  });
});

describe('diaphragm seals', () => {
  const sil = FILL_FLUIDS[0];
  it('fill fluid gets lighter when hot', () => {
    expect(fillDensity(sil, 20)).toBeCloseTo(934);
    expect(fillDensity(sil, 60)).toBeLessThan(934);
  });
  it('1 m of silicone oil ≈ 91.6 mbar', () => {
    expect(columnMbar(934, 1)).toBeCloseTo(91.6, 1);
  });
  it('two-seal DP does not depend on transmitter height', () => {
    const base = { levelAboveHiTapM: 2, processRho: 1000, fill: sil, sealSpacingM: 5, ambientC: 20 };
    const a = twoSealDpMbar({ ...base, txBelowHiSealM: 0 });
    const b = twoSealDpMbar({ ...base, txBelowHiSealM: 3 });
    expect(a).toBeCloseTo(b, 8);
    // = ρ_p g 2 − ρ_f g 5
    expect(a).toBeCloseTo(columnMbar(1000, 2) - columnMbar(934, 5), 6);
  });
});

describe('pressure switch', () => {
  const cfg = { setpoint: 10, deadband: 1, action: 'high' as const };
  it('trips at setpoint, resets below setpoint − deadband', () => {
    let s = switchStep(false, 10.1, cfg);
    expect(s).toBe(true);
    s = switchStep(s, 9.5, cfg);
    expect(s).toBe(true);
    s = switchStep(s, 8.9, cfg);
    expect(s).toBe(false);
  });
  it('damper reduces pulsation and chattering', () => {
    expect(damperAttenuation(5, 0)).toBe(1);
    expect(damperAttenuation(5, 1)).toBeLessThan(0.05);
    const noDamper = simulateSwitch({ mean: 9.5, amplitude: 1.5, freqHz: 2, tau: 0, cfg, seconds: 5 });
    const damper = simulateSwitch({ mean: 9.5, amplitude: 1.5, freqHz: 2, tau: 1, cfg, seconds: 5 });
    expect(noDamper.trips).toBeGreaterThan(5);
    expect(damper.trips).toBe(0);
  });
});

describe('RTD Pt100', () => {
  it('IEC 60751 table values', () => {
    expect(rtdResistance(0)).toBeCloseTo(100, 6);
    expect(rtdResistance(100)).toBeCloseTo(138.5055, 3);
    expect(rtdResistance(200)).toBeCloseTo(175.8560, 3);
    expect(rtdResistance(-100)).toBeCloseTo(60.2558, 3);
  });
  it('inverts', () => {
    for (const t of [-150, -20, 0, 37, 250, 600]) expect(rtdTemperature(rtdResistance(t))).toBeCloseTo(t, 4);
  });
  it('2-wire leads add error, 4-wire does not', () => {
    const r = rtdResistance(100);
    expect(rtdTemperature(measuredResistance(r, 2, 1)) - 100).toBeCloseTo(5.3, 1); // 2 Ω ≈ 5.3 °C
    expect(rtdTemperature(measuredResistance(r, 4, 5))).toBeCloseTo(100, 6);
  });
});

describe('thermocouples (NIST ITS-90)', () => {
  it.each([
    ['K', 100, 4.096],
    ['K', 500, 20.644],
    ['K', 1000, 41.276],
    ['K', -100, -3.554],
    ['J', 100, 5.269],
    ['J', 500, 27.393],
  ] as const)('type %s at %d °C = %f mV', (type, t, mv) => {
    expect(emf(type, t)).toBeCloseTo(mv, 2);
  });
  it('inverts', () => {
    expect(temperatureFromEmf('K', emf('K', 734.2))).toBeCloseTo(734.2, 3);
  });
  it('correct installation reads true temperature', () => {
    const r = tcReading({ type: 'K', hotC: 400, headC: 60, panelC: 25, extension: 'tc', cjc: true });
    expect(r.reading).toBeCloseTo(400, 3);
  });
  it('copper extension from a hot head reads low', () => {
    const r = tcReading({ type: 'K', hotC: 400, headC: 60, panelC: 25, extension: 'copper', cjc: true });
    expect(r.reading).toBeLessThan(400 - 30);
  });
  it('no CJC reads low by about the ambient', () => {
    const r = tcReading({ type: 'K', hotC: 400, headC: 25, panelC: 25, extension: 'tc', cjc: false });
    expect(400 - r.reading).toBeGreaterThan(20);
  });
});

describe('sensor response', () => {
  it('63.2 % after one time constant', () => {
    expect(firstOrderStep(10, 0, 100, 10)).toBeCloseTo(63.21, 2);
    expect(timeToFraction(0.632_12, 10)).toBeCloseTo(10, 2);
  });
  it('two lags are slower than one', () => {
    expect(twoLagStep(10, 0, 100, 10, 10)).toBeLessThan(firstOrderStep(10, 0, 100, 10));
    expect(twoLagStep(1000, 0, 100, 6, 30)).toBeCloseTo(100, 3);
  });
});

describe('Reynolds', () => {
  it('water in a 100 mm pipe at 1 m/s is turbulent', () => {
    const re = reynolds(998, 1, 0.1, 1.002e-3);
    expect(re).toBeCloseTo(99600, -2);
    expect(regime(re)).toBe('turbulent');
    expect(regime(1500)).toBe('laminar');
    expect(regime(3000)).toBe('transitional');
  });
  it('velocity from flow', () => {
    expect(velocity(28.27, 0.1)).toBeCloseTo(1.0, 2);
  });
});

describe('orifice', () => {
  const spec: MeterSpec = { element: 'orifice', D: 0.1, beta: 0.5, rho: 998, mu: 1.002e-3 };
  it('RHG discharge coefficient ≈ 0.60', () => {
    expect(orificeC(0.5, 1e6)).toBeGreaterThan(0.6);
    expect(orificeC(0.5, 1e6)).toBeLessThan(0.61);
  });
  it('flow and DP invert', () => {
    const dp = 25_000;
    const q = massFlow(spec, dp);
    expect(dpForFlow(spec, q)).toBeCloseTo(dp, -1);
  });
  it('DP goes with flow squared', () => {
    const q = massFlow(spec, 40_000);
    expect(dpForFlow(spec, q / 2) / 40_000).toBeCloseTo(0.25, 2);
  });
  it('square-root extraction', () => {
    expect(transmitterPercent(25, 100, true)).toBeCloseTo(50);
    expect(transmitterPercent(25, 100, false)).toBeCloseTo(25);
  });
  it('permanent loss is a fraction of DP', () => {
    const l = permanentLoss(spec, 10_000);
    expect(l).toBeGreaterThan(6000);
    expect(l).toBeLessThan(8000);
  });
});

describe('turbine & Coriolis', () => {
  it('turbine frequency', () => {
    expect(turbineFrequency(36, 10)).toBeCloseTo(100); // 36 m³/h = 10 L/s → 100 Hz at 10 p/L
    expect(turbineFlow(100, 10)).toBeCloseTo(36);
  });
  it('Coriolis frequency falls with density, and inverts', () => {
    expect(coriolisFrequency(1000)).toBeLessThan(coriolisFrequency(700));
    expect(coriolisDensity(coriolisFrequency(850))).toBeCloseTo(850, 6);
  });
});

describe('hydrostatic level', () => {
  const base: TankSetup = { legType: 'open', rho: 1000, zeroAboveTap: 0, span: 5, txBelowTap: 0, tapSpacing: 6, legRho: 1000, vapourMbar: 0 };
  it('open tank range 0–490 mbar for 5 m water', () => {
    const r = calibrationRange(base);
    expect(r.lrv).toBeCloseTo(0);
    expect(r.urv).toBeCloseTo(490.3, 1);
  });
  it('transmitter below the tap gives zero suppression', () => {
    const r = calibrationRange({ ...base, txBelowTap: 1 });
    expect(r.lrv).toBeCloseTo(98.07, 1);
  });
  it('wet leg gives zero elevation (negative LRV)', () => {
    const r = calibrationRange({ ...base, legType: 'wet', vapourMbar: 2000 });
    expect(r.lrv).toBeCloseTo(-588.4, 1);
    expect(r.urv).toBeCloseTo(-98.07, 1);
  });
  it('lighter liquid reads low', () => {
    const dp = dpAtLevel(base, 2.5, 800);
    expect(indicatedPercent(base, dp)).toBeCloseTo(40, 1);
  });
});

describe('time of flight', () => {
  it('speed of sound', () => {
    expect(soundSpeed(20)).toBeCloseTo(343.2, 1);
  });
  it('ultrasonic without temperature compensation reads high in hot vapour', () => {
    // sound travels faster in hot air → echo returns early → gauge thinks the surface is closer
    const r = reportedLevel({ tech: 'ultrasonic', tankHeight: 10, trueLevel: 4, vapourC: 60, sensorC: 60, tempCompensation: false });
    expect(r.reported).toBeGreaterThan(4.3);
    const ok = reportedLevel({ tech: 'ultrasonic', tankHeight: 10, trueLevel: 4, vapourC: 60, sensorC: 60, tempCompensation: true });
    expect(ok.reported).toBeCloseTo(4, 6);
  });
  it('radar ignores temperature', () => {
    const r = reportedLevel({ tech: 'radar', tankHeight: 10, trueLevel: 4, vapourC: 150, sensorC: 20, tempCompensation: false });
    expect(r.reported).toBeCloseTo(4, 6);
  });
});

describe('valves', () => {
  it('inherent characteristics', () => {
    expect(inherent('linear', 0.5)).toBe(0.5);
    expect(inherent('equal-percentage', 0.5)).toBeCloseTo(0.1414, 4);
    expect(inherent('quick-opening', 0.25)).toBeCloseTo(0.5);
  });
  it('low authority distorts linear towards quick-opening', () => {
    expect(installed('linear', 0.5, 1)).toBeCloseTo(0.5);
    expect(installed('linear', 0.5, 0.1)).toBeGreaterThan(0.8);
    expect(installed('linear', 1, 0.1)).toBeCloseTo(1);
  });
  it('Kv / Cv', () => {
    expect(kv(10, 1, 1)).toBeCloseTo(10);
    expect(kv(10, 4, 1)).toBeCloseTo(5);
    const r = sizeLiquid({ qM3h: 50, p1Bar: 10, p2Bar: 7, sg: 1, pvBar: 0.03, pcBar: 221, FL: 0.9 });
    expect(r.choked).toBe(false);
    expect(r.cv).toBeCloseTo(1.156 * 50 / Math.sqrt(3), 3);
  });
  it('choked flow', () => {
    expect(chokedDp(10, 0.03, 221, 0.9)).toBeCloseTo(0.81 * (10 - 0.9289 * 0.03), 2);
    const r = sizeLiquid({ qM3h: 50, p1Bar: 10, p2Bar: 1.1, sg: 1, pvBar: 0.5, pcBar: 221, FL: 0.9 });
    expect(r.choked).toBe(true);
  });
  it('valve selection keeps travel ≤ 80 %', () => {
    const v = selectValve(40)!;
    expect(v.travel).toBeLessThanOrEqual(0.8);
    expect(travelForCv(50, 50)).toBe(1);
  });
  it('cavitation states', () => {
    const pv = waterVapourPressure(20);
    expect(pv).toBeCloseTo(0.0234, 3);
    expect(analyse(10, 8, pv, 0.9).state).toBe('normal');
    expect(analyse(10, 3, pv, 0.9).state).toBe('cavitating');
    expect(analyse(10, 0.02, pv, 0.9).state).toBe('flashing');
  });
});

describe('HART', () => {
  it('UART framing with odd parity', () => {
    const bits = byteToBits(0xff);
    expect(bits).toHaveLength(11);
    expect(bits[0]).toBe(0);
    expect(bits[10]).toBe(1);
    expect(bits.slice(1, 10).reduce((a, b) => a + b, 0) % 2).toBe(1);
  });
  it('FSK averages to the DC current', () => {
    const w = fskWaveform([1, 1, 1, 1, 1, 1], 12, 200);
    expect(averageMa(w)).toBeCloseTo(12, 2);
  });
  it('floats', () => {
    expect(floatToBytes(3.14159).map((b) => b.toString(16))).toEqual(['40', '49', 'f', 'd0']);
    expect(bytesToFloat(floatToBytes(12.5))).toBe(12.5);
  });
  it('frames verify', () => {
    expect(verify(buildRequest(0, 1))).toBe(true);
    expect(verify(buildCmd1Response(0, 7, 6.25))).toBe(true);
    expect(checksum([0x02, 0x80, 0x01, 0x00])).toBe(0x83);
  });
});

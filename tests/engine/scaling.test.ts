import { describe, expect, it } from 'vitest';
import {
  applyFault,
  classifyNE43,
  loopBudget,
  maToPercent,
  maToPv,
  percentToMa,
  pvToMa,
  pvToPercent,
  receiverInterpret,
  senseVoltage,
  transmitterOutput,
  type Range,
} from '@/engine/signals/scaling';

const tank: Range = { lrv: 0, urv: 5 }; // level 0–5 m
const suppressed: Range = { lrv: 2, urv: 10 }; // bar, suppressed zero
const elevated: Range = { lrv: -1, urv: 1 }; // bar, compound / elevated zero

describe('4–20 mA scaling', () => {
  it('maps the textbook points', () => {
    expect(percentToMa(0)).toBe(4);
    expect(percentToMa(25)).toBe(8);
    expect(percentToMa(50)).toBe(12);
    expect(percentToMa(75)).toBe(16);
    expect(percentToMa(100)).toBe(20);
  });

  it('inverts mA back to percent', () => {
    expect(maToPercent(4)).toBe(0);
    expect(maToPercent(12)).toBe(50);
    expect(maToPercent(20)).toBe(100);
  });

  it('handles a suppressed-zero range (2–10 bar)', () => {
    expect(pvToMa(2, suppressed)).toBe(4);
    expect(pvToMa(6, suppressed)).toBe(12);
    expect(pvToMa(10, suppressed)).toBe(20);
    expect(maToPv(16, suppressed)).toBeCloseTo(8);
  });

  it('handles an elevated-zero range (−1 to +1 bar)', () => {
    expect(pvToMa(-1, elevated)).toBe(4);
    expect(pvToMa(0, elevated)).toBe(12);
    expect(pvToMa(1, elevated)).toBe(20);
  });

  it('round-trips PV → mA → PV', () => {
    for (const pv of [0, 0.37, 1.2, 2.5, 4.99, 5]) {
      expect(maToPv(pvToMa(pv, tank), tank)).toBeCloseTo(pv, 10);
    }
  });

  it('supports 0–20 mA for comparison', () => {
    expect(percentToMa(0, '0-20')).toBe(0);
    expect(percentToMa(50, '0-20')).toBe(10);
    expect(maToPv(10, tank, '0-20')).toBeCloseTo(2.5);
  });

  it('rejects a zero span', () => {
    expect(() => pvToPercent(1, { lrv: 3, urv: 3 })).toThrow(RangeError);
  });
});

describe('transmitter saturation (NE 43)', () => {
  it('saturates at 3.8 mA below range and 20.5 mA above', () => {
    expect(transmitterOutput(-1, tank)).toBe(3.8);
    expect(transmitterOutput(99, tank)).toBe(20.5);
    expect(transmitterOutput(2.5, tank)).toBe(12);
  });
});

describe('NE 43 classification', () => {
  it.each([
    [0, 'open-loop'],
    [3.0, 'fail-low'],
    [3.6, 'fail-low'],
    [3.7, 'indeterminate'],
    [3.9, 'under-range'],
    [4, 'normal'],
    [12, 'normal'],
    [20, 'normal'],
    [20.3, 'over-range'],
    [20.8, 'indeterminate'],
    [21, 'fail-high'],
    [22, 'fail-high'],
  ] as const)('%f mA → %s', (ma, status) => {
    expect(classifyNE43(ma)).toBe(status);
  });
});

describe('why the live zero matters', () => {
  it('4–20 mA receiver detects a broken wire', () => {
    const r = receiverInterpret(applyFault(12, 'wire-break'), tank, '4-20');
    expect(r.alarm).toBe(true);
    expect(r.pv).toBeNull();
    expect(r.status).toBe('open-loop');
  });

  it('0–20 mA receiver silently reads a broken wire as an empty tank', () => {
    const r = receiverInterpret(applyFault(12, 'wire-break'), tank, '0-20');
    expect(r.alarm).toBe(false);
    expect(r.pv).toBe(0);
  });

  it('accepts under/over-range saturation without alarming', () => {
    expect(receiverInterpret(3.9, tank, '4-20').alarm).toBe(false);
    expect(receiverInterpret(20.4, tank, '4-20').alarm).toBe(false);
  });
});

describe('loop electrics', () => {
  it('250 Ω turns 4–20 mA into 1–5 V', () => {
    expect(senseVoltage(4)).toBeCloseTo(1);
    expect(senseVoltage(20)).toBeCloseTo(5);
  });

  it('computes the loop voltage budget', () => {
    // 24 V supply, 250 Ω receiver, 10.5 V lift-off transmitter
    const b = loopBudget({ supplyVolts: 24, loadOhms: 250, ma: 20, minVolts: 10.5 });
    expect(b.terminalVolts).toBeCloseTo(19);
    expect(b.ok).toBe(true);
    expect(b.maxLoadOhms).toBeCloseTo(613.6, 1); // (24 − 10.5) / 0.022
  });

  it('flags a loop with too much resistance', () => {
    const b = loopBudget({ supplyVolts: 24, loadOhms: 600, wireOhms: 100, ma: 20, minVolts: 12 });
    expect(b.ok).toBe(false);
  });
});

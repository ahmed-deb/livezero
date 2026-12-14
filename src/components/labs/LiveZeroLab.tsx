import { useEffect, useMemo, useRef, useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout, type Tone } from '@/components/ui/Readout';
import { SignalScale } from '@/components/charts/SignalScale';
import { TrendChart } from '@/components/charts/TrendChart';
import { Tank } from '@/components/instruments/Tank';
import { Transmitter } from '@/components/instruments/Transmitter';
import {
  applyFault,
  pvToPercent,
  receiverInterpret,
  senseVoltage,
  transmitterOutput,
  type FaultMode,
  type Range,
  type SignalStandard,
  type SignalStatus,
} from '@/engine/signals/scaling';

/* ------------------------------------------------------------------ */
/* Lab configuration                                                   */
/* ------------------------------------------------------------------ */

const RANGE: Range = { lrv: 0, urv: 5 }; // LT-101 calibrated 0–5 m
const TANK_HEIGHT_M = 6; // physical tank is taller than the calibrated range
const SENSE_OHMS = 250;
const TREND_CAPACITY = 150; // 15 s at 100 ms
const DOT_SPEED_PX_PER_S_PER_MA = 6;

const STATUS_LABEL: Record<SignalStatus | 'accepted', string> = {
  'open-loop': 'Open loop (0 mA)',
  'fail-low': 'Failure — downscale',
  indeterminate: 'Indeterminate',
  'under-range': 'Under-range',
  normal: 'Normal',
  'over-range': 'Over-range (saturated)',
  'fail-high': 'Failure — upscale',
  accepted: 'Accepted (no checks)',
};

/* ------------------------------------------------------------------ */
/* Insight text: explains what the learner is seeing right now        */
/* ------------------------------------------------------------------ */

function insight(args: {
  level: number;
  fault: FaultMode;
  standard: SignalStandard;
  plcPv: number | null;
}): { tone: Tone; title: string; body: string } {
  const { level, fault, standard, plcPv } = args;
  const lv = `${level.toFixed(2)} m`;
  const shown = plcPv === null ? '' : `${plcPv.toFixed(2)} m`;

  if (standard === '4-20') {
    if (fault === 'wire-break')
      return {
        tone: 'ok',
        title: 'Fault detected ✓',
        body: 'The PLC sees 0 mA, which is below the live zero of 4 mA. A real measurement can never be that low, so the PLC marks the signal BAD and raises an alarm instead of trusting it.',
      };
    if (fault === 'fail-low')
      return {
        tone: 'ok',
        title: 'Transmitter reported its own failure ✓',
        body: 'The transmitter found an internal or sensor problem and drove its output to 3.6 mA (NAMUR NE 43 downscale). The PLC recognises anything ≤ 3.6 mA as a failure signal, not as a level.',
      };
    if (fault === 'fail-high')
      return {
        tone: 'ok',
        title: 'Transmitter reported its own failure ✓',
        body: 'This time the transmitter is configured for upscale failure and drives 21 mA. Anything ≥ 21 mA is outside the valid band, so the PLC flags it.',
      };
    if (level > RANGE.urv)
      return {
        tone: 'warn',
        title: 'Above the calibrated range',
        body: `The level is above the URV (${RANGE.urv} m). The transmitter cannot report more than 100 %, so it saturates at 20.5 mA. The signal is still valid, but flagged as over-range.`,
      };
    if (level < 0.05)
      return {
        tone: 'live',
        title: 'Empty tank = 4 mA, not 0',
        body: 'At 0 % the loop still carries 4 mA. The transmitter stays powered, and the PLC knows the wiring is intact. That is the "live" zero.',
      };
    return {
      tone: 'live',
      title: 'Healthy loop',
      body: 'Move the level and watch the current follow: 4 mA at 0 %, 12 mA at 50 %, 20 mA at 100 %. Then break the wire.',
    };
  }

  // 0–20 mA receiver
  if (fault !== 'none')
    return {
      tone: 'fault',
      title: 'Danger: wrong value, no alarm',
      body:
        fault === 'wire-break'
          ? `With 0–20 mA, 0 mA is a valid reading: 0 %. The PLC shows the tank as EMPTY (${shown}) while it actually holds ${lv}. An operator, or a control loop, could keep filling it.`
          : `With 0–20 mA there is no fault band. The PLC just converts ${applyFault(0, fault).toFixed(1)} mA into a level and shows ${shown}. The real level is ${lv}, and nobody knows anything is wrong.`,
    };
  if (level < 0.05)
    return {
      tone: 'warn',
      title: 'No current = no power',
      body: 'At 0 % a 0–20 mA transmitter would have to output 0 mA. But a 2-wire transmitter gets its power from the loop current itself. At 0 mA it has nothing to run on. Lifting zero to 4 mA leaves about 3.5 mA for its electronics.',
    };
  return {
    tone: 'neutral',
    title: 'Works fine… while nothing is wrong',
    body: 'A 0–20 mA loop measures normally when healthy. Now simulate a wire break and compare what the PLC shows with the 4–20 mA case.',
  };
}

/* ------------------------------------------------------------------ */
/* Loop diagram geometry (viewBox 640 × 320)                           */
/* ------------------------------------------------------------------ */

// Conventional current path: PSU(+) → TX(+) → through TX → TX(−) → PLC AI → 250 Ω → PSU(−) → back to PSU(+)
const LOOP_PATH =
  'M480 72 H400 V232 H272 H250 V252 H272 H430 V215 H480 H610 H625 V100 H610 H480 V72';
const BREAK_X = 320;

/* ------------------------------------------------------------------ */

export default function LiveZeroLab() {
  const [level, setLevel] = useState(2.5);
  const [standard, setStandard] = useState<SignalStandard>('4-20');
  const [fault, setFault] = useState<FaultMode>('none');

  const ma = useMemo(() => applyFault(transmitterOutput(level, RANGE, standard), fault), [level, standard, fault]);
  const reading = receiverInterpret(ma, RANGE, standard);
  const volts = senseVoltage(ma, SENSE_OHMS);
  const pct = pvToPercent(level, RANGE);
  const info = insight({ level, fault, standard, plcPv: reading.pv });
  const plcWrong = reading.pv !== null && Math.abs(reading.pv - Math.min(level, RANGE.urv)) > 0.02;

  /* --- Trend sampling (10 Hz) --- */
  const maRef = useRef(ma);
  maRef.current = ma;
  const [samples, setSamples] = useState<number[]>([]);
  useEffect(() => {
    const id = window.setInterval(() => {
      setSamples((s) => {
        const next = s.length >= TREND_CAPACITY ? s.slice(1) : s.slice();
        next.push(maRef.current);
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  /* --- Moving "charge" dots along the loop; speed ∝ current --- */
  const dotsRef = useRef<SVGPathElement>(null);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    let raf = 0;
    let last = performance.now();
    let offset = 0;
    const tick = (t: number) => {
      const dt = (t - last) / 1000;
      last = t;
      offset -= maRef.current * DOT_SPEED_PX_PER_S_PER_MA * dt;
      dotsRef.current?.setAttribute('stroke-dashoffset', offset.toFixed(1));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const txDisplay = fault === 'wire-break' ? '' : fault === 'none' ? `${ma.toFixed(2)} mA` : 'FAIL';
  const txStatus = fault === 'wire-break' ? 'off' : fault === 'none' ? 'ok' : 'fault';
  const plcTone: Tone = reading.alarm ? 'fault' : plcWrong ? 'fault' : 'live';

  return (
    <section className="not-prose my-10 overflow-hidden xl:-mx-32 rounded-2xl bg-white shadow-sm ring-1 ring-mist/70">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 bg-navy px-5 py-3 text-white">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-live">Lab 0.1</p>
          <h3 className="text-lg font-semibold">The live zero: why 0 % = 4 mA</h3>
        </div>
        <span className="rounded-full bg-navy-soft px-3 py-1 font-mono text-xs text-mist">LT-101 · 0–5 m → 4–20 mA</span>
      </header>

      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        {/* Diagram */}
        <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
          <svg viewBox="0 10 640 310" className="w-full" role="img" aria-label="Two-wire 4 to 20 milliamp loop: tank level transmitter, 24 volt supply and PLC analog input">
            {/* zone labels */}
            <line x1={452} x2={452} y1={30} y2={312} stroke={brand.mist} strokeDasharray="5 5" />
            <text x={300} y={22} textAnchor="middle" fontSize={11} letterSpacing={2} fill={brand.steel}>FIELD</text>
            <text x={545} y={22} textAnchor="middle" fontSize={11} letterSpacing={2} fill={brand.steel}>CONTROL ROOM</text>

            <Tank
              x={70}
              y={50}
              width={130}
              height={220}
              fill={level / TANK_HEIGHT_M}
              tag="TK-101"
              marks={[
                { at: RANGE.urv / TANK_HEIGHT_M, label: 'URV 5 m' },
                { at: 0, label: 'LRV 0 m' },
              ]}
            />

            {/* wires */}
            <path d={LOOP_PATH} fill="none" stroke={brand.navy} strokeWidth={3} strokeLinejoin="round" />
            {fault !== 'wire-break' && (
              <path
                ref={dotsRef}
                d={LOOP_PATH}
                fill="none"
                stroke={brand.live}
                strokeWidth={6}
                strokeLinecap="round"
                strokeDasharray="0 22"
              />
            )}
            {fault === 'wire-break' && (
              <g>
                <rect x={BREAK_X - 9} y={224} width={18} height={16} fill={brand.white} />
                <line x1={BREAK_X - 9} x2={BREAK_X - 6} y1={232} y2={226} stroke={brand.navy} strokeWidth={3} strokeLinecap="round" />
                <line x1={BREAK_X + 9} x2={BREAK_X + 6} y1={232} y2={238} stroke={brand.navy} strokeWidth={3} strokeLinecap="round" />
                <text x={BREAK_X} y={262} textAnchor="middle" fontSize={11} fontWeight={600} fill={brand.fault}>
                  wire broken
                </text>
              </g>
            )}

            {/* mA badge on the cable */}
            <g transform="translate(336 198)">
              <rect x={-40} y={-13} width={80} height={22} rx={11} fill={brand.navy} />
              <text x={0} y={2} textAnchor="middle" fontSize={12} fontFamily="IBM Plex Mono, monospace" fill={brand.white}>
                {ma.toFixed(2)} mA
              </text>
            </g>

            <Transmitter cx={236} cy={240} tag="LT-101" display={txDisplay} status={txStatus} />

            {/* Power supply */}
            <g>
              <rect x={480} y={50} width={130} height={70} rx={8} fill={brand.navySoft} />
              <text x={545} y={80} textAnchor="middle" fontSize={14} fontWeight={600} fill={brand.white}>24 V DC</text>
              <text x={545} y={98} textAnchor="middle" fontSize={10.5} fill={brand.mist}>loop power supply</text>
              <text x={488} y={76} fontSize={11} fontWeight={700} fill={brand.live}>+</text>
              <text x={598} y={104} fontSize={11} fontWeight={700} fill={brand.mist}>−</text>
            </g>

            {/* PLC analog input */}
            <g>
              <rect x={480} y={170} width={130} height={110} rx={8} fill={brand.cloud} stroke={brand.navySoft} strokeWidth={1.5} />
              <text x={545} y={190} textAnchor="middle" fontSize={12} fontWeight={600} fill={brand.navy}>PLC · AI-01</text>
              <line x1={480} x2={498} y1={215} y2={215} stroke={brand.navy} strokeWidth={2} />
              <polyline
                points="498,215 503,207 513,223 523,207 533,223 543,207 553,223 558,215"
                fill="none"
                stroke={brand.navy}
                strokeWidth={2}
                strokeLinejoin="round"
              />
              <line x1={558} x2={610} y1={215} y2={215} stroke={brand.navy} strokeWidth={2} />
              <text x={528} y={240} textAnchor="middle" fontSize={11} fill={brand.navySoft}>{SENSE_OHMS} Ω</text>
              <text x={545} y={266} textAnchor="middle" fontSize={13} fontFamily="IBM Plex Mono, monospace" fill={brand.navy}>
                {volts.toFixed(2)} V
              </text>
            </g>
          </svg>
        </div>

        {/* Controls */}
        <div className="flex flex-col gap-5 p-5">
          <Slider
            label="Tank level"
            value={level}
            min={0}
            max={TANK_HEIGHT_M}
            step={0.01}
            unit="m"
            onChange={setLevel}
            hint={`${pct.toFixed(1)} % of calibrated span`}
          />
          <Segmented
            label="PLC input configured for"
            value={standard}
            onChange={setStandard}
            options={[
              { value: '4-20', label: '4–20 mA' },
              { value: '0-20', label: '0–20 mA' },
            ]}
          />
          <Segmented
            label="Simulate a fault"
            value={fault}
            onChange={setFault}
            columns={2}
            options={[
              { value: 'none', label: 'None' },
              { value: 'wire-break', label: 'Wire break' },
              { value: 'fail-low', label: 'Fail low 3.6' },
              { value: 'fail-high', label: 'Fail high 21' },
            ]}
          />
        </div>
      </div>

      {/* Readouts */}
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Actual level" value={level.toFixed(2)} unit="m" />
        <Readout label="Loop current" value={ma.toFixed(2)} unit="mA" tone="live" big />
        <Readout label="PLC shows" value={reading.pv === null ? 'BAD' : reading.pv.toFixed(2)} unit={reading.pv === null ? undefined : 'm'} tone={plcTone} big />
        <Readout label="Signal status" value={STATUS_LABEL[reading.status]} tone={reading.alarm ? 'fault' : reading.status === 'normal' || reading.status === 'accepted' ? 'neutral' : 'warn'} mono={false} />
      </div>

      {/* Insight */}
      <div
        className={[
          'mx-5 mb-4 rounded-xl border-l-4 px-4 py-3',
          info.tone === 'fault'
            ? 'border-fault bg-fault/8'
            : info.tone === 'warn'
              ? 'border-warn bg-warn/10'
              : info.tone === 'ok'
                ? 'border-ok bg-ok/10'
                : 'border-live bg-live/10',
        ].join(' ')}
        aria-live="polite"
      >
        <p className="font-semibold text-navy">{info.title}</p>
        <p className="mt-1 text-sm leading-relaxed text-navy-soft">{info.body}</p>
      </div>

      {/* Scale + trend */}
      <div className="grid gap-4 border-t border-cloud px-5 py-4 lg:grid-cols-2">
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-steel">Signal band (NAMUR NE 43)</p>
          <SignalScale ma={ma} standard={standard} />
        </div>
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-steel">Trend, loop current</p>
          <TrendChart
            samples={samples}
            capacity={TREND_CAPACITY}
            min={0}
            max={24}
            gridLines={[4, 12, 20]}
            badBelow={standard === '4-20' ? 3.6 : undefined}
            badAbove={standard === '4-20' ? 21 : undefined}
            unit="mA"
            windowLabel="−15 s"
            height={130}
          />
        </div>
      </div>
    </section>
  );
}

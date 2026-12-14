import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Readout } from '@/components/ui/Readout';
import { Gauge } from '@/components/instruments/Gauge';
import { Insight, LabButton, LabFrame, LabLabel } from './LabFrame';
import {
  FIVE_POINT,
  hysteresisPct,
  randomTransmitter,
  runPoint,
  spanTrim,
  zeroTrim,
  type TestPoint,
  type Transmitter,
} from '@/engine/pressure/calibration';

const TOL = 0.25; // ± % of span
const URV = 10;

type Phase = 'as-found' | 'as-left';

/* ------------------------------------------------------------------ */
/* Error plot                                                          */
/* ------------------------------------------------------------------ */

function ErrorPlot({ current, ghost }: { current: TestPoint[]; ghost?: TestPoint[] }) {
  const W = 600;
  const H = 230;
  const pad = { l: 46, r: 12, t: 12, b: 30 };
  const all = [...current, ...(ghost ?? [])].map((p) => Math.abs(p.errorPct));
  const lim = Math.max(1, Math.ceil(Math.max(0, ...all) * 2) / 2 + 0.25);
  const x = (pct: number) => pad.l + (pct / 100) * (W - pad.l - pad.r);
  const y = (e: number) => pad.t + ((lim - e) / (2 * lim)) * (H - pad.t - pad.b);
  const line = (pts: TestPoint[], dir: 'up' | 'down') =>
    pts
      .filter((p) => p.dir === dir)
      .map((p) => `${x(p.pct)},${y(p.errorPct)}`)
      .join(' ');
  const gridY = [-lim, -lim / 2, 0, lim / 2, lim];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Calibration error in percent of span against test point">
      <rect x={pad.l} y={y(TOL)} width={W - pad.l - pad.r} height={y(-TOL) - y(TOL)} fill={brand.ok} opacity={0.14} />
      <text x={W - pad.r - 4} y={y(TOL) - 4} textAnchor="end" fontSize={10.5} fill={brand.ok}>
        tolerance ±{TOL} %
      </text>
      {gridY.map((g) => (
        <g key={g}>
          <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} stroke={g === 0 ? brand.steel : brand.cloud} />
          <text x={pad.l - 6} y={y(g) + 3.5} textAnchor="end" fontSize={10.5} fill={brand.steel} fontFamily="IBM Plex Mono, monospace">
            {g > 0 ? '+' : g < 0 ? '−' : ''}
            {Math.abs(g).toFixed(2)}
          </text>
        </g>
      ))}
      {[0, 25, 50, 75, 100].map((p) => (
        <text key={p} x={x(p)} y={H - 10} textAnchor="middle" fontSize={10.5} fill={brand.steel} fontFamily="IBM Plex Mono, monospace">
          {p}%
        </text>
      ))}
      {ghost && (
        <g opacity={0.3}>
          <polyline points={line(ghost, 'up')} fill="none" stroke={brand.steel} strokeWidth={2} strokeDasharray="4 3" />
          <polyline points={line(ghost, 'down')} fill="none" stroke={brand.steel} strokeWidth={2} strokeDasharray="4 3" />
        </g>
      )}
      <polyline points={line(current, 'up')} fill="none" stroke={brand.live} strokeWidth={2.5} />
      <polyline points={line(current, 'down')} fill="none" stroke={brand.warn} strokeWidth={2.5} />
      {current.map((p, i) => (
        <circle key={i} cx={x(p.pct)} cy={y(p.errorPct)} r={4.5} fill={p.dir === 'up' ? brand.live : brand.warn} stroke={brand.white} strokeWidth={1.5} />
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Diagnosis of the as-found results                                   */
/* ------------------------------------------------------------------ */

function diagnose(points: TestPoint[]): string {
  const at = (pct: number) => points.find((p) => p.pct === pct && p.dir === 'up')?.errorPct ?? 0;
  const e0 = at(0);
  const e100 = at(100);
  const slope = e100 - e0;
  const parts: string[] = [];
  if (Math.abs(e0) > 0.1) parts.push(`a zero error of about ${e0 > 0 ? '+' : ''}${e0.toFixed(2)} % (the whole line is shifted ${e0 > 0 ? 'up' : 'down'})`);
  if (Math.abs(slope) > 0.1)
    parts.push(`a span error: the error changes by ${slope > 0 ? '+' : ''}${slope.toFixed(2)} % from 0 to 100 % (the line is tilted)`);
  if (!parts.length) return 'The errors are small and flat: this transmitter is in good shape.';
  return `The plot shows ${parts.join(', and ')}.`;
}

/* ------------------------------------------------------------------ */

export default function CalibrationLab() {
  const [seed, setSeed] = useState(7);
  const [tx, setTx] = useState<Transmitter>(() => randomTransmitter(7, 0, URV));
  const [phase, setPhase] = useState<Phase>('as-found');
  const [points, setPoints] = useState<TestPoint[]>([]);
  const [asFound, setAsFound] = useState<TestPoint[] | null>(null);
  const [trims, setTrims] = useState<string[]>([]);

  const next = FIVE_POINT[points.length];
  const finished = points.length === FIVE_POINT.length;
  const last = points[points.length - 1];
  const allPass = finished && points.every((p) => p.pass);
  const maxErr = points.reduce((m, p) => Math.max(m, Math.abs(p.errorPct)), 0);

  const record = () => {
    if (!next) return;
    setPoints((pts) => [...pts, runPoint(tx, next.pct, next.dir, TOL)]);
  };
  const recordAll = () => setPoints(FIVE_POINT.map((p) => runPoint(tx, p.pct, p.dir, TOL)));

  const doZero = () => {
    setTx(zeroTrim(tx));
    setTrims((t) => [...t, 'Zero trim at 0 bar']);
  };
  const doSpan = () => {
    setTx(spanTrim(tx));
    setTrims((t) => [...t, 'Upper trim at 10 bar']);
  };
  const startAsLeft = () => {
    setAsFound(phase === 'as-found' ? points : asFound);
    setPhase('as-left');
    setPoints([]);
  };
  const newTransmitter = () => {
    const s = seed + 1;
    setSeed(s);
    setTx(randomTransmitter(s, 0, URV));
    setPhase('as-found');
    setPoints([]);
    setAsFound(null);
    setTrims([]);
  };

  const applied = last?.appliedBar ?? 0;
  const shownMa = last?.measuredMa ?? 4;

  return (
    <LabFrame number="2.3" title="5-point calibration: as-found, trim, as-left" badge={`PT-201 · 0–${URV} bar · ±${TOL} % span`}>
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        {/* Bench */}
        <div className="border-b border-cloud p-4 lg:border-r lg:border-b-0">
          <LabLabel>Calibration bench</LabLabel>
          <div className="flex flex-wrap items-center justify-around gap-4">
            <div className="text-center">
              <svg viewBox="0 0 120 90" className="mx-auto w-28" aria-hidden="true">
                <rect x={20} y={40} width={80} height={30} rx={6} fill={brand.navySoft} />
                <rect x={52} y={10} width={16} height={32} fill={brand.mist} stroke={brand.navy} />
                <line x1={40} x2={80} y1={10} y2={10} stroke={brand.navy} strokeWidth={5} strokeLinecap="round" />
                <text x={60} y={60} textAnchor="middle" fontSize={10} fill={brand.white}>hand pump</text>
              </svg>
              <p className="text-xs text-steel">pressure source</p>
            </div>
            <Gauge label="Reference gauge" value={applied} min={0} max={URV} unit="bar" divisions={5} decimals={3} size={140} />
            <div className="flex flex-col items-center">
              <div className="rounded-xl bg-navy-soft px-4 py-3 text-center">
                <p className="text-xs font-semibold text-white">PT-201</p>
                <p className="text-[11px] text-mist">under test</p>
              </div>
              <span className="text-xs text-steel">4–20 mA →</span>
            </div>
            <div className="rounded-xl bg-navy px-4 py-3 text-center">
              <p className="text-[11px] uppercase tracking-wide text-mist">mA meter</p>
              <p className="tabular font-mono text-2xl text-live">{shownMa.toFixed(3)}</p>
            </div>
          </div>

          <div className="mt-4">
            <LabLabel>
              Error plot {phase === 'as-left' && asFound ? '· grey dashed = as-found' : ''} · <span className="text-live">● rising</span>{' '}
              <span className="text-warn">● falling</span>
            </LabLabel>
            <ErrorPlot current={points} ghost={phase === 'as-left' ? (asFound ?? undefined) : undefined} />
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col gap-4 p-5">
          <div>
            <LabLabel>Step 1 · {phase === 'as-found' ? 'As-found test' : 'As-left test'}</LabLabel>
            <p className="mb-3 text-sm text-navy-soft">
              {finished
                ? 'Test complete.'
                : `Next: ${next.pct} % (${((next.pct / 100) * URV).toFixed(1)} bar), approached ${next.dir === 'up' ? 'from below ↑' : 'from above ↓'}.`}
            </p>
            <div className="flex flex-wrap gap-2">
              <LabButton onClick={record} disabled={finished}>
                Apply &amp; record
              </LabButton>
              <LabButton variant="secondary" onClick={recordAll} disabled={finished}>
                Run all
              </LabButton>
            </div>
          </div>

          <div className={finished && phase === 'as-found' ? '' : 'opacity-40'}>
            <LabLabel>Step 2 · Adjust (sensor trim)</LabLabel>
            <div className="flex flex-wrap gap-2">
              <LabButton variant="secondary" onClick={doZero} disabled={!finished || phase !== 'as-found'}>
                Zero trim @ 0 bar
              </LabButton>
              <LabButton variant="secondary" onClick={doSpan} disabled={!finished || phase !== 'as-found'}>
                Upper trim @ {URV} bar
              </LabButton>
            </div>
            {trims.length > 0 && <p className="mt-2 text-xs text-steel">Done: {trims.join(' → ')}</p>}
          </div>

          <div className={finished && phase === 'as-found' ? '' : 'opacity-40'}>
            <LabLabel>Step 3 · Verify</LabLabel>
            <LabButton onClick={startAsLeft} disabled={!finished || phase !== 'as-found'}>
              Run as-left test
            </LabButton>
          </div>

          <div className="mt-auto border-t border-cloud pt-4">
            <LabButton variant="secondary" onClick={newTransmitter}>
              New transmitter
            </LabButton>
          </div>
        </div>
      </div>

      {/* Results table */}
      <div className="overflow-x-auto border-t border-cloud px-5 py-4">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-steel">
              <th className="py-1.5 pr-2 font-medium">Point</th>
              <th className="pr-2 font-medium">Applied</th>
              <th className="pr-2 font-medium">Expected</th>
              <th className="pr-2 font-medium">Measured</th>
              <th className="pr-2 font-medium">Error (% span)</th>
              <th className="font-medium">Result</th>
            </tr>
          </thead>
          <tbody className="tabular font-mono">
            {FIVE_POINT.map((fp, i) => {
              const r = points[i];
              return (
                <tr key={i} className={`border-t border-cloud ${i === points.length ? 'bg-live/8' : ''}`}>
                  <td className="py-1.5 pr-2">
                    {fp.pct}% {fp.dir === 'up' ? '↑' : '↓'}
                  </td>
                  <td className="pr-2">{r ? `${r.appliedBar.toFixed(2)} bar` : '–'}</td>
                  <td className="pr-2">{r ? `${r.expectedMa.toFixed(3)} mA` : '–'}</td>
                  <td className="pr-2">{r ? `${r.measuredMa.toFixed(3)} mA` : '–'}</td>
                  <td className={`pr-2 ${r && !r.pass ? 'text-fault' : ''}`}>{r ? `${r.errorPct >= 0 ? '+' : ''}${r.errorPct.toFixed(3)}` : '–'}</td>
                  <td className="font-sans">
                    {r ? (
                      r.pass ? (
                        <span className="font-semibold text-ok">Pass</span>
                      ) : (
                        <span className="font-semibold text-fault">Fail</span>
                      )
                    ) : (
                      ''
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Phase" value={phase === 'as-found' ? 'As-found' : 'As-left'} mono={false} />
        <Readout label="Max error" value={points.length ? maxErr.toFixed(3) : '–'} unit="% span" tone={points.length ? (maxErr <= TOL ? 'ok' : 'fault') : 'neutral'} big />
        <Readout label="Hysteresis" value={finished ? hysteresisPct(points).toFixed(3) : '–'} unit="% span" />
        <Readout
          label="Verdict"
          value={finished ? (allPass ? 'PASS' : 'FAIL') : 'in progress'}
          tone={finished ? (allPass ? 'ok' : 'fault') : 'neutral'}
          mono={false}
        />
      </div>

      <div className="px-5 pb-5">
        {!finished && points.length === 0 && phase === 'as-found' && (
          <Insight tone="live" title="Record the as-found condition first">
            Never adjust before you test. The as-found results show how much the instrument drifted since its last calibration. That
            history tells you if the calibration interval is right.
          </Insight>
        )}
        {!finished && points.length > 0 && (
          <Insight tone="neutral" title="Keep going">
            Go up to 100 %, then come back down. Approaching each point from one direction only (never overshoot and come back) is what
            lets you measure hysteresis.
          </Insight>
        )}
        {finished && phase === 'as-found' && (
          <Insight tone={allPass ? 'ok' : 'fault'} title={allPass ? 'As-found: PASS. No adjustment needed' : 'As-found: FAIL. Adjustment needed'}>
            {diagnose(points)}{' '}
            {!allPass && 'Apply the zero trim first (at 0 bar), then the upper trim (at 10 bar), then run the as-left test.'}
          </Insight>
        )}
        {finished && phase === 'as-left' && (
          <Insight tone={allPass ? 'ok' : 'fault'} title={allPass ? 'As-left: PASS ✓  Instrument can return to service' : 'As-left: FAIL'}>
            {allPass
              ? `Every point is within ±${TOL} %. The small gap left between the rising and falling lines is hysteresis: it is mechanical and no trim can remove it. Record both as-found and as-left results on the calibration certificate.`
              : trims.length === 0
                ? 'No trim was applied, so nothing changed. Go back with New transmitter, or try the trims this time.'
                : 'Check the trim order: the upper trim must come after the zero trim, because it is calculated from the zero point. Try again with a new transmitter.'}
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

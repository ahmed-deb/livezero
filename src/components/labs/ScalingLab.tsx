import { useMemo, useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { LinePlot } from '@/components/charts/LinePlot';
import { Insight, LabButton, LabFrame, LabLabel } from './LabFrame';
import { maToPv, pvToMa, pvToPercent, senseVoltage } from '@/engine/signals/scaling';

type Preset = 'normal' | 'suppressed' | 'elevated';
const PRESETS: Record<Preset, { lrv: number; urv: number; label: string; unit: string; note: string }> = {
  normal: { lrv: 0, urv: 10, label: '0 to 10 bar', unit: 'bar', note: 'Zero-based range: LRV = 0.' },
  suppressed: { lrv: 2, urv: 10, label: '2 to 10 bar', unit: 'bar', note: 'Suppressed zero: LRV is above zero. 4 mA means 2 bar, not 0.' },
  elevated: { lrv: -1, urv: 1, label: '−1 to +1 bar', unit: 'bar', note: 'Elevated zero: LRV is below zero (vacuum or negative DP). 12 mA means 0 bar.' },
};

function randomQuestion(seed: number) {
  const r = (n: number) => {
    const x = Math.sin(seed * 9301 + n * 49297) * 233280;
    return x - Math.floor(x);
  };
  const ranges = [
    [0, 16],
    [0, 250],
    [2, 10],
    [-1, 4],
    [50, 150],
    [0, 600],
    [-50, 50],
  ];
  const [lrv, urv] = ranges[Math.floor(r(1) * ranges.length)];
  const ma = Math.round((4 + r(2) * 16) * 100) / 100;
  return { lrv, urv, ma };
}

export default function ScalingLab() {
  const [preset, setPreset] = useState<Preset>('suppressed');
  const { lrv, urv, unit, note } = PRESETS[preset];
  const [pct, setPct] = useState(50);
  const pv = lrv + (pct / 100) * (urv - lrv);
  const ma = pvToMa(pv, { lrv, urv });

  /* practice */
  const [seed, setSeed] = useState(1);
  const q = useMemo(() => randomQuestion(seed), [seed]);
  const answer = maToPv(q.ma, { lrv: q.lrv, urv: q.urv });
  const [guess, setGuess] = useState('');
  const [checked, setChecked] = useState(false);
  const g = Number(guess.replace(',', '.'));
  const correct = checked && guess !== '' && Math.abs(g - answer) <= Math.abs(q.urv - q.lrv) * 0.005;
  const [score, setScore] = useState({ right: 0, total: 0 });

  const check = () => {
    if (guess === '' || checked) return;
    setChecked(true);
    const ok = Math.abs(g - answer) <= Math.abs(q.urv - q.lrv) * 0.005;
    setScore((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 }));
  };
  const next = () => {
    setSeed((s) => s + 1);
    setGuess('');
    setChecked(false);
  };

  // twin-scale ladder
  const ladderY = (p: number) => 270 - (p / 100) * 230;

  return (
    <LabFrame number="0.2" title="Ranges & scaling: any LRV, any URV" badge="mA = 4 + 16 × (PV − LRV)/(URV − LRV)">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="grid items-center gap-2 border-b border-cloud p-4 md:grid-cols-[220px_1fr] lg:border-r lg:border-b-0">
          <svg viewBox="0 0 220 300" className="mx-auto w-full max-w-[230px]" role="img" aria-label="Process value scale next to milliamp scale">
            <text x={50} y={22} textAnchor="middle" fontSize={11} fontWeight={600} fill={brand.navy}>
              PV ({unit})
            </text>
            <text x={170} y={22} textAnchor="middle" fontSize={11} fontWeight={600} fill={brand.navy}>
              Signal (mA)
            </text>
            <line x1={70} x2={70} y1={40} y2={270} stroke={brand.navy} strokeWidth={3} />
            <line x1={150} x2={150} y1={40} y2={270} stroke={brand.navy} strokeWidth={3} />
            {[0, 25, 50, 75, 100].map((p) => (
              <g key={p}>
                <line x1={62} x2={70} y1={ladderY(p)} y2={ladderY(p)} stroke={brand.navy} />
                <text x={58} y={ladderY(p) + 4} textAnchor="end" fontSize={11} fill={brand.navySoft} fontFamily="IBM Plex Mono, monospace">
                  {Number((lrv + (p / 100) * (urv - lrv)).toFixed(2))}
                </text>
                <line x1={150} x2={158} y1={ladderY(p)} y2={ladderY(p)} stroke={brand.navy} />
                <text x={162} y={ladderY(p) + 4} fontSize={11} fill={brand.navySoft} fontFamily="IBM Plex Mono, monospace">
                  {4 + p * 0.16}
                </text>
                <text x={110} y={ladderY(p) + 4} textAnchor="middle" fontSize={9.5} fill={brand.mist}>
                  {p}%
                </text>
              </g>
            ))}
            <line x1={70} x2={150} y1={ladderY(pct)} y2={ladderY(pct)} stroke={brand.live} strokeWidth={3} />
            <circle cx={70} cy={ladderY(pct)} r={6} fill={brand.fault} />
            <circle cx={150} cy={ladderY(pct)} r={6} fill={brand.live} />
            <text x={20} y={292} fontSize={10.5} fill={brand.steel}>LRV ↔ 4 mA · URV ↔ 20 mA</text>
          </svg>
          <LinePlot
            ariaLabel="Loop current against process value"
            x={{ min: lrv, max: urv, label: `Process value (${unit})` }}
            y={{ min: 0, max: 24, ticks: [0, 4, 8, 12, 16, 20, 24], label: 'mA' }}
            series={[{ points: [[lrv, 4], [urv, 20]], color: brand.navy }]}
            markers={[{ x: pv, y: ma, color: brand.live, label: `${ma.toFixed(2)} mA` }]}
            hLines={[{ y: 4, label: 'LRV = 4 mA', color: brand.steel }, { y: 20, label: 'URV = 20 mA', color: brand.steel }]}
            vLines={lrv < 0 && urv > 0 ? [{ x: 0, label: '0', color: brand.warn }] : []}
            height={260}
          />
        </div>
        <div className="flex flex-col gap-5 p-5">
          <Segmented
            label="Range type"
            value={preset}
            onChange={(p) => setPreset(p)}
            options={[
              { value: 'normal', label: 'Zero-based' },
              { value: 'suppressed', label: 'Suppressed' },
              { value: 'elevated', label: 'Elevated' },
            ]}
          />
          <p className="-mt-2 text-sm text-navy-soft">{note}</p>
          <Slider label="Process value" value={pv} min={lrv} max={urv} step={(urv - lrv) / 400} unit={unit} onChange={(v) => setPct(pvToPercent(v, { lrv, urv }))} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Process value" value={pv.toFixed(2)} unit={unit} />
        <Readout label="% of span" value={pct.toFixed(1)} unit="%" />
        <Readout label="Loop current" value={ma.toFixed(2)} unit="mA" tone="live" big />
        <Readout label="Across 250 Ω" value={senseVoltage(ma).toFixed(2)} unit="V" />
      </div>

      {/* Practice */}
      <div className="border-t border-cloud px-5 py-4">
        <LabLabel>
          Practice · score {score.right}/{score.total}
        </LabLabel>
        <p className="text-navy">
          A transmitter is ranged <b className="font-mono">{q.lrv} to {q.urv}</b>. The PLC reads <b className="font-mono">{q.ma.toFixed(2)} mA</b>. What is the process value?
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            inputMode="decimal"
            value={guess}
            onChange={(e) => {
              setGuess(e.target.value);
              setChecked(false);
            }}
            onKeyDown={(e) => e.key === 'Enter' && check()}
            placeholder="your answer"
            className="w-40 rounded-lg border border-mist px-3 py-2 font-mono focus:outline-2 focus:outline-live"
            aria-label="Your answer"
          />
          <LabButton onClick={check} disabled={guess === '' || checked}>
            Check
          </LabButton>
          <LabButton variant="secondary" onClick={next}>
            New question
          </LabButton>
        </div>
        {checked && (
          <div className="mt-3">
            <Insight tone={correct ? 'ok' : 'fault'} title={correct ? 'Correct ✓' : `Not quite. The answer is ${answer.toFixed(3)}`}>
              PV = LRV + (mA − 4)/16 × span = {q.lrv} + ({q.ma.toFixed(2)} − 4)/16 × {q.urv - q.lrv} = <b>{answer.toFixed(3)}</b>
            </Insight>
          </div>
        )}
      </div>
    </LabFrame>
  );
}

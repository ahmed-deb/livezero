import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { LinePlot, sample } from '@/components/charts/LinePlot';
import { Insight, LabFrame, LabLabel } from './LabFrame';
import { dpForFlow, permanentLoss, type Element } from '@/engine/flow/orifice';

const D = 0.15; // 6" line
const RHO = 998;
const MU = 1.002e-3;
const QMAX = 150; // m³/h design maximum

export default function OrificeLab() {
  const [element, setElement] = useState<Element>('orifice');
  const [beta, setBeta] = useState(0.6);
  const [q, setQ] = useState(75);
  const [sqrt, setSqrt] = useState<'on' | 'off'>('on');

  const spec = { element, D, beta, rho: RHO, mu: MU };
  const dpOf = (qq: number) => dpForFlow(spec, (qq / 3600) * RHO) / 100; // mbar
  const dpMax = dpOf(QMAX);
  const dp = dpOf(q);
  const pct = Math.min(dp / dpMax, 1.04);
  const shown = sqrt === 'on' ? Math.sqrt(pct) * QMAX : pct * QMAX;
  const err = shown - q;
  const loss = permanentLoss(spec, dp * 100) / 100;

  // pressure profile drawing
  const p1 = 1;
  const pv = 1 - 0.85 * pct;
  const p2 = 1 - ((loss / Math.max(dpMax, 1)) * 0.85);
  const py = (p: number) => 232 - p * 108;

  return (
    <LabFrame number="4.2" title="Orifice plate & Venturi: DP ∝ flow²" badge={`150 mm water line · 0–${QMAX} m³/h`}>
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
          <svg viewBox="0 0 600 240" className="w-full" role="img" aria-label="Pipe with flow element and pressure profile">
            <line x1={20} x2={580} y1={30} y2={30} stroke={brand.navy} strokeWidth={4} />
            <line x1={20} x2={580} y1={90} y2={90} stroke={brand.navy} strokeWidth={4} />
            {element === 'orifice' ? (
              <g>
                <rect x={296} y={30} width={8} height={30 - 30 * beta} fill={brand.navy} />
                <rect x={296} y={60 + 30 * beta} width={8} height={30 - 30 * beta} fill={brand.navy} />
              </g>
            ) : (
              <path d={`M220 32 L290 ${60 - 30 * beta} L320 ${60 - 30 * beta} L420 32 M220 88 L290 ${60 + 30 * beta} L320 ${60 + 30 * beta} L420 88`} fill="none" stroke={brand.navy} strokeWidth={3} />
            )}
            <text x={300} y={18} textAnchor="middle" fontSize={11} fill={brand.navySoft}>
              {element === 'orifice' ? `orifice β = ${beta.toFixed(2)}` : `Venturi β = ${beta.toFixed(2)}`}
            </text>
            {/* taps */}
            <line x1={270} x2={270} y1={90} y2={110} stroke={brand.navy} strokeWidth={2} />
            <line x1={element === 'orifice' ? 330 : 305} x2={element === 'orifice' ? 330 : 305} y1={90} y2={110} stroke={brand.navy} strokeWidth={2} />
            <text x={262} y={122} fontSize={10} fill={brand.navySoft}>H</text>
            <text x={element === 'orifice' ? 333 : 308} y={122} fontSize={10} fill={brand.navySoft}>L</text>
            {/* pressure profile */}
            <polyline
              points={[
                [20, py(p1)],
                [260, py(p1)],
                [element === 'orifice' ? 330 : 305, py(pv)],
                [element === 'orifice' ? 360 : 330, py(pv - 0.02)],
                [element === 'orifice' ? 470 : 430, py(p2)],
                [580, py(p2)],
              ]
                .map((p) => p.join(','))
                .join(' ')}
              fill="none"
              stroke={brand.fault}
              strokeWidth={2.5}
              style={{ transition: 'all 200ms' }}
            />
            <text x={24} y={py(p1) - 6} fontSize={10.5} fill={brand.fault}>pressure along the pipe</text>
            <text x={490} y={py(p2) - 6} fontSize={10.5} fill={brand.fault}>
              lost: {loss.toFixed(0)} mbar
            </text>
          </svg>
          <LabLabel>DP against flow</LabLabel>
          <LinePlot
            ariaLabel="Differential pressure against flow rate"
            x={{ min: 0, max: QMAX, label: 'Flow (m³/h)' }}
            y={{ min: 0, max: dpMax * 1.05, label: 'DP (mbar)' }}
            series={[{ points: sample(dpOf, 0, QMAX, 80), color: brand.navy }]}
            markers={[{ x: q, y: dp, color: brand.live, label: `${dp.toFixed(0)} mbar` }]}
            vLines={[{ x: QMAX * 0.1, label: '10 % flow', color: brand.warn }]}
            height={200}
          />
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Segmented label="Element" value={element} onChange={setElement} options={[{ value: 'orifice', label: 'Orifice plate' }, { value: 'venturi', label: 'Venturi' }]} />
          <Slider label="Beta ratio β = d/D" value={beta} min={0.3} max={0.75} step={0.01} onChange={setBeta} />
          <Slider label="Actual flow" value={q} min={0} max={QMAX} step={0.5} decimals={1} unit="m³/h" onChange={setQ} />
          <Segmented label="Square-root extraction" value={sqrt} onChange={setSqrt} options={[{ value: 'on', label: 'On (correct)' }, { value: 'off', label: 'Off (mistake)' }]} />
          <p className="text-xs text-steel">DP range at {QMAX} m³/h: 0–{dpMax.toFixed(0)} mbar</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="DP" value={dp.toFixed(1)} unit="mbar" />
        <Readout label="DP % of range" value={(pct * 100).toFixed(1)} unit="%" />
        <Readout label="DCS shows" value={shown.toFixed(1)} unit="m³/h" tone={Math.abs(err) > 1 ? 'fault' : 'live'} big />
        <Readout label="Permanent loss" value={loss.toFixed(0)} unit="mbar" />
      </div>
      <div className="px-5 pb-5">
        {sqrt === 'off' ? (
          <Insight tone="fault" title={`Square root missing: shows ${shown.toFixed(1)} instead of ${q.toFixed(1)} m³/h`}>
            DP rises with the <b>square</b> of flow. Half flow gives only a quarter of the DP. Without square-root extraction (in the
            transmitter <b>or</b> in the DCS, never both!), the display reads low everywhere except at 0 and 100 %.
          </Insight>
        ) : q < QMAX * 0.15 ? (
          <Insight tone="warn" title="Low flow: tiny DP">
            At {((q / QMAX) * 100).toFixed(0)} % flow the DP is only {(pct * 100).toFixed(1)} % of range. Any small zero error in the
            transmitter becomes a big flow error. That's why a DP meter's practical turndown is only about 3:1 to 5:1 (use low-flow cut-off,
            or a second transmitter for low range).
          </Insight>
        ) : (
          <Insight tone="live" title="Bernoulli at work">
            The fluid speeds up through the restriction and its pressure drops. The DP between the taps tells you the flow:
            Q ∝ √DP. Compare the permanent pressure loss of an orifice with a Venturi: same DP, much less energy wasted.
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

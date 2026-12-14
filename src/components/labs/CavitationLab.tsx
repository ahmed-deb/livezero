import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Readout } from '@/components/ui/Readout';
import { LinePlot } from '@/components/charts/LinePlot';
import { Insight, LabFrame, LabLabel } from './LabFrame';
import { analyse, profile, waterVapourPressure, type FlowState } from '@/engine/valves/cavitation';

const STATE_TEXT: Record<FlowState, { tone: 'ok' | 'live' | 'warn' | 'fault'; title: string; body: string }> = {
  normal: { tone: 'ok', title: 'No cavitation', body: 'The pressure at the vena contracta stays well above the vapour pressure. Quiet, no damage.' },
  incipient: { tone: 'warn', title: 'Incipient cavitation', body: 'The average pressure (the line) is still above Pv, but local turbulent eddies dip below the vapour pressure and the first bubbles form and collapse. Some noise, slow damage over time.' },
  cavitating: { tone: 'fault', title: 'Cavitation: bubbles form, then implode', body: 'The plotted line is the AVERAGE pressure. Turbulent eddies at the vena contracta dip far below it, under the vapour pressure, so the liquid boils locally; then the pressure recovers and the bubbles collapse violently against the trim and body. Gravel-like noise, vibration, and pitting that can destroy a valve in weeks.' },
  choked: { tone: 'fault', title: 'Choked flow', body: 'So much vapour at the vena contracta that more ΔP no longer increases flow. Severe cavitation. Needs anti-cavitation trim, staged pressure drop, or a different system design.' },
  flashing: { tone: 'fault', title: 'Flashing: outlet pressure below vapour pressure', body: 'The bubbles never collapse: the liquid partly turns to vapour and stays that way downstream. High velocity two-phase flow erodes the trim and body (smooth, polished damage). Use hardened materials and a larger outlet.' },
};

export default function CavitationLab() {
  const [p1, setP1] = useState(10);
  const [p2, setP2] = useState(4);
  const [tC, setTC] = useState(60);
  const [FL, setFL] = useState(0.9);
  const pv = waterVapourPressure(tC);
  const p2c = Math.min(p2, p1 - 0.05);
  const a = analyse(p1, p2c, pv, FL);
  const info = STATE_TEXT[a.state];
  const bubbles = a.state === 'cavitating' || a.state === 'choked' || a.state === 'flashing' || a.state === 'incipient';

  return (
    <LabFrame number="6.3" title="Cavitation and flashing" badge="P_vc = P1 − ΔP / FL²">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
          <svg viewBox="0 0 600 110" className="w-full" role="img" aria-label="Flow through a control valve">
            <path d="M20 25 H230 Q300 25 300 50 Q300 25 370 25 H580" fill="none" stroke={brand.navy} strokeWidth={4} />
            <path d="M20 85 H230 Q300 85 300 60 Q300 85 370 85 H580" fill="none" stroke={brand.navy} strokeWidth={4} />
            <rect x={292} y={4} width={16} height={44} fill={brand.navySoft} />
            <text x={300} y={104} textAnchor="middle" fontSize={10.5} fill={brand.navySoft}>vena contracta</text>
            {bubbles &&
              Array.from({ length: a.state === 'incipient' ? 4 : 14 }, (_, i) => {
                const x0 = 300 + (i % 7) * 9;
                const y0 = 46 + ((i * 7) % 18);
                return (
                  <circle key={i} cx={x0} cy={y0} r={2 + (i % 3)} fill={brand.white} stroke={brand.fault} strokeWidth={1.2}>
                    <animate attributeName="cx" values={`${x0};${x0 + 90 + (i % 4) * 20}`} dur={`${0.6 + (i % 5) * 0.12}s`} repeatCount="indefinite" />
                    {a.state !== 'flashing' && <animate attributeName="r" values={`${2 + (i % 3)};0`} dur={`${0.6 + (i % 5) * 0.12}s`} repeatCount="indefinite" />}
                  </circle>
                );
              })}
          </svg>
          <LabLabel>Pressure through the valve</LabLabel>
          <LinePlot
            ariaLabel="Pressure profile through the valve with vapour pressure line"
            x={{ min: 0, max: 1, ticks: [0, 0.2, 0.45, 0.8, 1], format: (v) => (v === 0 ? 'in' : v === 0.45 ? 'vena c.' : v === 1 ? 'out' : '') }}
            y={{ min: Math.min(-0.5, a.pvc - 0.5), max: p1 * 1.1, label: 'bar(a)' }}
            series={[{ points: profile(p1, p2c, FL), color: brand.navy, width: 3 }]}
            hLines={[{ y: pv, color: brand.fault, label: `vapour pressure ${pv.toFixed(2)} bar(a) at ${tC} °C` }]}
            hBands={[{ from: Math.min(-0.5, a.pvc - 0.5), to: pv, color: brand.fault, opacity: 0.1 }]}
            markers={[{ x: 0.45, y: a.pvc, color: a.pvc < pv ? brand.fault : brand.live, label: `${a.pvc.toFixed(2)}` }]}
            height={240}
          />
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Slider label="Inlet pressure P1" value={p1} min={2} max={20} step={0.1} decimals={1} unit="bar(a)" onChange={setP1} />
          <Slider label="Outlet pressure P2" value={p2} min={0.05} max={19.5} step={0.05} unit="bar(a)" onChange={setP2} />
          <Slider label="Water temperature" value={tC} min={10} max={99} step={1} decimals={0} unit="°C" onChange={setTC} />
          <Slider label="Pressure recovery factor FL" value={FL} min={0.5} max={0.98} step={0.01} onChange={setFL} hint="High FL (globe, anti-cav trim) = less recovery = safer" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="ΔP" value={(p1 - p2c).toFixed(2)} unit="bar" />
        <Readout label="Vena contracta" value={a.pvc.toFixed(2)} unit="bar(a)" tone={a.pvc < pv ? 'fault' : 'neutral'} />
        <Readout label="σ = (P1−Pv)/ΔP" value={Number.isFinite(a.sigma) ? a.sigma.toFixed(2) : '∞'} />
        <Readout label="State" value={a.state} mono={false} tone={info.tone} big />
      </div>
      <div className="px-5 pb-5">
        <Insight tone={info.tone} title={info.title}>
          {info.body}
          {a.state === 'cavitating' || a.state === 'choked'
            ? ' Fixes: raise P2 (put the valve lower or further downstream), split the drop across two valves, use multi-stage anti-cavitation trim, or a valve with higher FL.'
            : ''}
        </Insight>
        <p className="mt-2 text-xs text-steel">Simplified teaching model: thresholds for incipient and full cavitation are approximate. Real sizing follows IEC 60534 / ISA-RP75.23 and vendor data.</p>
      </div>
    </LabFrame>
  );
}

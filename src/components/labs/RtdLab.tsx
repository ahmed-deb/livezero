import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { LinePlot, sample } from '@/components/charts/LinePlot';
import { Insight, LabFrame, LabLabel } from './LabFrame';
import { RTD_CLASS, leadOhms, measuredResistance, rtdResistance, rtdTemperature, type Wiring } from '@/engine/temperature/rtd';

export default function RtdLab() {
  const [t, setT] = useState(150);
  const [wiring, setWiring] = useState<'2' | '3' | '4'>('2');
  const [length, setLength] = useState(50);
  const [area, setArea] = useState('0.5');
  const [mismatch, setMismatch] = useState(0.05);
  const w = Number(wiring) as Wiring;
  const rLead = leadOhms(length, Number(area));
  const r = rtdResistance(t);
  const rMeas = measuredResistance(r, w, rLead, w === 3 ? mismatch : 0);
  const tMeas = rtdTemperature(rMeas);
  const err = tMeas - t;
  const tolA = RTD_CLASS.A(t);
  const tolB = RTD_CLASS.B(t);

  const wires = w;
  return (
    <LabFrame number="3.1" title="RTD (Pt100): wiring and lead resistance" badge="IEC 60751 · α = 0.00385">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
          <svg viewBox="0 0 600 170" className="w-full" role="img" aria-label={`${w}-wire RTD connection`}>
            {/* sensor */}
            <rect x={30} y={50} width={90} height={70} rx={8} fill="#FADBD8" stroke={brand.navy} strokeWidth={2} />
            <polyline points="45,85 52,72 60,98 68,72 76,98 84,72 92,98 100,72 106,85" fill="none" stroke={brand.navy} strokeWidth={2} />
            <text x={75} y={40} textAnchor="middle" fontSize={11.5} fontWeight={600} fill={brand.navy}>Pt100 at {t.toFixed(0)} °C</text>
            <text x={75} y={138} textAnchor="middle" fontSize={11} fill={brand.navySoft} fontFamily="IBM Plex Mono, monospace">
              {r.toFixed(2)} Ω
            </text>
            {/* leads */}
            {Array.from({ length: wires }, (_, i) => {
              const y = 60 + (i * 50) / Math.max(wires - 1, 1);
              const color = [brand.fault, brand.fault, brand.white, brand.white][i];
              return (
                <g key={i}>
                  <line x1={120} x2={460} y1={y} y2={y} stroke={brand.navy} strokeWidth={5} />
                  <line x1={120} x2={460} y1={y} y2={y} stroke={color === brand.white ? '#F2F3F4' : color} strokeWidth={3} />
                  <rect x={270} y={y - 7} width={26} height={14} fill={brand.white} stroke={brand.steel} />
                  <text x={283} y={y + 3.5} textAnchor="middle" fontSize={8} fill={brand.steel}>R</text>
                </g>
              );
            })}
            <text x={283} y={150} textAnchor="middle" fontSize={11} fill={brand.steel}>
              {length} m, each lead {rLead.toFixed(2)} Ω
            </text>
            {/* transmitter */}
            <rect x={460} y={40} width={110} height={90} rx={10} fill={brand.navySoft} />
            <text x={515} y={70} textAnchor="middle" fontSize={11} fontWeight={600} fill={brand.white}>TT</text>
            <text x={515} y={92} textAnchor="middle" fontSize={11} fill={brand.mist} fontFamily="IBM Plex Mono, monospace">
              sees {rMeas.toFixed(2)} Ω
            </text>
            <text x={515} y={112} textAnchor="middle" fontSize={12} fill={brand.live} fontFamily="IBM Plex Mono, monospace">
              {tMeas.toFixed(2)} °C
            </text>
          </svg>
          <LabLabel>Callendar–Van Dusen curve</LabLabel>
          <LinePlot
            ariaLabel="Pt100 resistance against temperature"
            x={{ min: -200, max: 600, label: 'Temperature (°C)', ticks: [-200, 0, 200, 400, 600] }}
            y={{ min: 0, max: 320, label: 'Ω', ticks: [0, 100, 200, 300] }}
            series={[{ points: sample((x) => rtdResistance(x), -200, 600, 160), color: brand.navy }]}
            markers={[{ x: t, y: r, color: brand.live, label: `${r.toFixed(1)} Ω` }]}
            hLines={[{ y: 100, label: '100 Ω at 0 °C', color: brand.steel }]}
            height={200}
          />
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Slider label="Process temperature" value={t} min={-100} max={500} step={1} decimals={0} unit="°C" onChange={setT} />
          <Segmented
            label="Wiring"
            value={wiring}
            onChange={setWiring}
            options={[
              { value: '2', label: '2-wire' },
              { value: '3', label: '3-wire' },
              { value: '4', label: '4-wire' },
            ]}
          />
          <Slider label="Cable length" value={length} min={1} max={300} step={1} decimals={0} unit="m" onChange={setLength} />
          <Segmented label="Core size (mm²)" value={area} onChange={setArea} options={['0.5', '0.75', '1.5'].map((a) => ({ value: a, label: a }))} />
          {w === 3 && (
            <Slider label="Lead mismatch (3-wire)" value={mismatch} min={0} max={0.5} step={0.01} unit="Ω" onChange={setMismatch} hint="Difference between the two compensated leads (loose terminal, different lengths)" />
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="True temperature" value={t.toFixed(1)} unit="°C" />
        <Readout label="Indicated" value={tMeas.toFixed(2)} unit="°C" tone="live" big />
        <Readout label="Error" value={(err >= 0 ? '+' : '') + err.toFixed(2)} unit="°C" tone={Math.abs(err) > tolB ? 'fault' : Math.abs(err) > tolA ? 'warn' : 'ok'} />
        <Readout label="Class A / B tolerance" value={`±${tolA.toFixed(2)} / ±${tolB.toFixed(2)}`} unit="°C" />
      </div>
      <div className="px-5 pb-5">
        {w === 2 ? (
          <Insight tone={Math.abs(err) > tolB ? 'fault' : 'warn'} title={`2-wire: the leads read as extra temperature (+${err.toFixed(1)} °C)`}>
            The transmitter can't tell lead resistance from sensor resistance. Every ohm reads as about +2.6 °C. That's why 2-wire is only used
            with head-mounted transmitters, where the leads are a few centimetres long.
          </Insight>
        ) : w === 3 ? (
          <Insight tone={Math.abs(err) > tolA ? 'warn' : 'ok'} title="3-wire: lead resistance cancels, if the leads match">
            The transmitter measures one lead and subtracts it, assuming both leads are equal. That works well, until a terminal gets loose
            or corroded. Move the mismatch slider: {mismatch.toFixed(2)} Ω gives {err.toFixed(2)} °C error.
          </Insight>
        ) : (
          <Insight tone="ok" title="4-wire: lead resistance has no effect">
            Two wires carry the excitation current, two separate wires measure the voltage directly at the sensor. No current flows in the sense
            wires, so their resistance doesn't matter. This is the choice for the best accuracy.
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Readout } from '@/components/ui/Readout';
import { Insight, LabFrame, LabLabel } from './LabFrame';
import { FLUIDS, profile, regime, reynolds, velocity } from '@/engine/flow/reynolds';

export default function ReynoldsLab() {
  const [fluidIdx, setFluidIdx] = useState(0);
  const [dMm, setDMm] = useState(100);
  const [q, setQ] = useState(30);
  const fluid = FLUIDS[fluidIdx];
  const gas = fluid.rho < 100;
  const qMax = gas ? 3000 : 300;
  const v = velocity(q, dMm / 1000);
  const re = reynolds(fluid.rho, v, dMm / 1000, fluid.mu);
  const reg = regime(re);

  // log-scale Re bar from 10 to 1e8
  const lx = (r: number) => 20 + ((Math.log10(Math.max(r, 10)) - 1) / 7) * 560;

  // velocity profile arrows
  const rows = 15;
  const arrows = Array.from({ length: rows }, (_, i) => {
    const r = -1 + (2 * i) / (rows - 1);
    return { y: 60 + (i * 120) / (rows - 1), len: 20 + 240 * profile(r, re) };
  });

  return (
    <LabFrame number="4.1" title="Reynolds number & velocity profile" badge="Re = ρ · v · D / μ">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
          <svg viewBox="0 0 600 300" className="w-full" role="img" aria-label={`Velocity profile in a pipe, ${reg} flow`}>
            <rect x={20} y={50} width={560} height={140} fill="#EBF5FB" />
            <line x1={20} x2={580} y1={50} y2={50} stroke={brand.navy} strokeWidth={4} />
            <line x1={20} x2={580} y1={190} y2={190} stroke={brand.navy} strokeWidth={4} />
            <line x1={60} x2={60} y1={55} y2={185} stroke={brand.steel} strokeDasharray="3 3" />
            {arrows.map((a, i) => (
              <g key={i}>
                <line x1={60} x2={60 + a.len} y1={a.y} y2={a.y} stroke={brand.navy} strokeWidth={1.8} style={{ transition: 'all 200ms' }} />
                <polygon points={`${60 + a.len},${a.y} ${54 + a.len},${a.y - 4} ${54 + a.len},${a.y + 4}`} fill={brand.navy} style={{ transition: 'all 200ms' }} />
              </g>
            ))}
            <polyline
              points={arrows.map((a) => `${60 + a.len},${a.y}`).join(' ')}
              fill="none"
              stroke={brand.live}
              strokeWidth={2.5}
              style={{ transition: 'all 200ms' }}
            />
            <text x={20} y={38} fontSize={12} fontWeight={600} fill={brand.navy}>
              Velocity profile ({reg})
            </text>
            {/* Re bar */}
            <rect x={lx(10)} y={225} width={lx(2300) - lx(10)} height={16} fill={brand.live} opacity={0.5} />
            <rect x={lx(2300)} y={225} width={lx(4000) - lx(2300)} height={16} fill={brand.warn} opacity={0.6} />
            <rect x={lx(4000)} y={225} width={lx(1e8) - lx(4000)} height={16} fill={brand.navySoft} opacity={0.5} />
            {[10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8].map((r) => (
              <text key={r} x={lx(r)} y={258} textAnchor="middle" fontSize={10.5} fill={brand.steel} fontFamily="IBM Plex Mono, monospace">
                {r >= 1e3 ? `1e${Math.log10(r)}` : r}
              </text>
            ))}
            <text x={lx(150)} y={218} textAnchor="middle" fontSize={10.5} fill={brand.navySoft}>laminar</text>
            <text x={lx(3000)} y={218} textAnchor="middle" fontSize={10.5} fill={brand.navySoft}>trans.</text>
            <text x={lx(1e6)} y={218} textAnchor="middle" fontSize={10.5} fill={brand.navySoft}>turbulent</text>
            <g style={{ transform: `translateX(${lx(Math.min(re, 1e8))}px)`, transition: 'transform 200ms' }}>
              <polygon points="-7,268 7,268 0,244" fill={brand.fault} />
              <text x={0} y={286} textAnchor="middle" fontSize={11} fontWeight={600} fill={brand.fault} fontFamily="IBM Plex Mono, monospace">
                Re = {re < 1e5 ? re.toFixed(0) : re.toExponential(2)}
              </text>
            </g>
          </svg>
        </div>
        <div className="flex flex-col gap-4 p-5">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
            Fluid
            <select
              value={fluidIdx}
              onChange={(e) => {
                const i = Number(e.target.value);
                setFluidIdx(i);
                setQ(FLUIDS[i].rho < 100 ? 600 : 30);
              }}
              className="rounded-lg border border-mist bg-white px-3 py-2 font-normal focus:outline-2 focus:outline-live"
            >
              {FLUIDS.map((f, i) => (
                <option key={f.name} value={i}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          <Slider label="Pipe inner diameter" value={dMm} min={15} max={500} step={1} decimals={0} unit="mm" onChange={setDMm} />
          <Slider label="Flow rate" value={q} min={0.1} max={qMax} step={qMax / 1000} decimals={1} unit="m³/h" onChange={setQ} />
          <LabLabel>Fluid properties</LabLabel>
          <p className="-mt-3 font-mono text-sm text-navy-soft">
            ρ = {fluid.rho} kg/m³ · μ = {(fluid.mu * 1000).toPrecision(3)} mPa·s
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Velocity" value={v.toFixed(2)} unit="m/s" />
        <Readout label="Reynolds number" value={re < 1e5 ? re.toFixed(0) : re.toExponential(2)} tone="live" big />
        <Readout label="Regime" value={reg} mono={false} tone={reg === 'turbulent' ? 'neutral' : 'warn'} />
        <Readout label="Velocity check" value={v > (gas ? 30 : 3) ? 'high' : v < (gas ? 2 : 0.3) ? 'low' : 'typical'} mono={false} />
      </div>
      <div className="px-5 pb-5">
        {reg === 'laminar' ? (
          <Insight tone="warn" title="Laminar flow: a parabolic profile">
            The fluid near the wall barely moves; the centre moves twice as fast as the average. Most DP meters, turbines and vortex meters are
            calibrated for <b>turbulent</b> flow and lose accuracy here. Common with viscous oils in small pipes. Coriolis and positive
            displacement meters handle it well.
          </Insight>
        ) : reg === 'transitional' ? (
          <Insight tone="warn" title="Transitional: unpredictable">
            The flow switches between laminar and turbulent. Avoid metering here if you can: change the pipe size, the meter type, or the
            operating temperature.
          </Insight>
        ) : (
          <Insight tone="live" title="Turbulent flow: a flat profile">
            Eddies mix the flow, so most of the cross-section moves at nearly the same speed. This is the normal condition for water, gas and
            light hydrocarbons, and what most flowmeters expect. Still, they need straight pipe upstream so the profile is fully developed.
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { Gauge } from '@/components/instruments/Gauge';
import { Insight, LabFrame } from './LabFrame';
import { atmosphereAtAltitudeBar, convert, type PressureUnit } from '@/engine/pressure/units';
import { gaugeFromAbsolute, vacuumBar } from '@/engine/pressure/references';

const SCALE_MAX = 4; // bar(a) shown on the ladder
const UNIT_OPTIONS: { value: PressureUnit; label: string }[] = [
  { value: 'bar', label: 'bar' },
  { value: 'kPa', label: 'kPa' },
  { value: 'psi', label: 'psi' },
  { value: 'kg/cm²', label: 'kg/cm²' },
];

export default function PressureReferenceLab() {
  const [absBar, setAbsBar] = useState(3.0);
  const [altitude, setAltitude] = useState(0);
  const [unit, setUnit] = useState<PressureUnit>('bar');

  const atm = atmosphereAtAltitudeBar(altitude);
  const gauge = gaugeFromAbsolute(absBar, atm);
  const vac = vacuumBar(absBar, atm);
  const u = (bar: number) => convert(bar, 'bar', unit);
  const dec = unit === 'kPa' ? 1 : 2;

  /* --- ladder geometry --- */
  const H = 330;
  const top = 20;
  const bottom = 300;
  const y = (barA: number) => bottom - (barA / SCALE_MAX) * (bottom - top);
  const isVac = absBar < atm;

  return (
    <LabFrame number="2.1" title="Absolute, gauge and vacuum" badge="one pressure, three readings">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="grid items-center gap-2 border-b border-cloud p-4 md:grid-cols-[minmax(0,260px)_1fr] lg:border-r lg:border-b-0">
          {/* Pressure ladder */}
          <svg viewBox={`0 0 260 ${H}`} className="w-full max-w-[280px]" role="img" aria-label="Pressure scale from perfect vacuum to 4 bar absolute">
            {/* vacuum region */}
            <rect x={60} y={y(atm)} width={60} height={bottom - y(atm)} fill={brand.warn} opacity={0.12} />
            <rect x={60} y={top} width={60} height={bottom - top} fill="none" stroke={brand.mist} />
            {[0, 1, 2, 3, 4].map((b) => (
              <g key={b}>
                <line x1={52} x2={60} y1={y(b)} y2={y(b)} stroke={brand.steel} />
                <text x={48} y={y(b) + 4} textAnchor="end" fontSize={11} fill={brand.steel} fontFamily="IBM Plex Mono, monospace">
                  {b}
                </text>
              </g>
            ))}
            <text x={48} y={12} textAnchor="end" fontSize={10} fill={brand.steel}>bar(a)</text>

            {/* zero absolute */}
            <line x1={60} x2={250} y1={bottom} y2={bottom} stroke={brand.navy} strokeWidth={2} />
            <text x={128} y={bottom + 16} fontSize={11} fill={brand.navy}>Perfect vacuum (0 abs)</text>

            {/* atmosphere */}
            <line x1={60} x2={250} y1={y(atm)} y2={y(atm)} stroke={brand.steel} strokeWidth={2} strokeDasharray="6 4" style={{ transition: 'all 150ms' }} />
            <text x={128} y={y(atm) + (isVac ? -6 : 15)} fontSize={11} fill={brand.steel}>
              Atmosphere {atm.toFixed(3)}
            </text>

            {/* process */}
            <line x1={60} x2={250} y1={y(absBar)} y2={y(absBar)} stroke={brand.fault} strokeWidth={2.5} style={{ transition: 'all 150ms' }} />
            <text x={128} y={y(absBar) + (isVac ? 15 : -6)} fontSize={11} fontWeight={600} fill={brand.fault}>
              Process
            </text>

            {/* absolute bracket */}
            <line x1={78} x2={78} y1={bottom} y2={y(absBar)} stroke={brand.navy} strokeWidth={5} strokeLinecap="round" />
            {/* gauge bracket */}
            <line
              x1={102}
              x2={102}
              y1={y(atm)}
              y2={y(absBar)}
              stroke={isVac ? brand.warn : brand.live}
              strokeWidth={5}
              strokeLinecap="round"
            />
            <text x={78} y={bottom + 30} textAnchor="middle" fontSize={10} fontWeight={600} fill={brand.navy}>ABS</text>
            <text x={102} y={bottom + 30} textAnchor="middle" fontSize={10} fontWeight={600} fill={isVac ? '#b9740a' : '#12876f'}>
              {isVac ? 'VAC' : 'GAUGE'}
            </text>
          </svg>

          {/* Gauges */}
          <div className="flex flex-wrap justify-center gap-3">
            <Gauge label="Absolute gauge" value={u(absBar)} min={0} max={u(4)} unit={`${unit}(a)`} divisions={4} decimals={dec} size={150} />
            <Gauge label="Pressure gauge" value={u(Math.max(gauge, 0))} min={0} max={u(3)} unit={`${unit}(g)`} divisions={3} decimals={dec} size={150} />
            <Gauge
              label="Compound gauge"
              value={u(gauge)}
              min={u(-1)}
              max={u(3)}
              unit={`${unit}(g)`}
              divisions={4}
              decimals={dec}
              shadeBelow={0}
              size={150}
            />
          </div>
        </div>

        <div className="flex flex-col gap-5 p-5">
          <Slider label="Process pressure (absolute)" value={absBar} min={0} max={SCALE_MAX} step={0.01} unit="bar(a)" onChange={setAbsBar} />
          <Slider
            label="Site altitude"
            value={altitude}
            min={0}
            max={3000}
            step={10}
            decimals={0}
            unit="m"
            onChange={setAltitude}
            hint="Higher site → lower atmospheric pressure"
          />
          <Segmented label="Display units" value={unit} onChange={setUnit} options={UNIT_OPTIONS} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Absolute" value={u(absBar).toFixed(dec)} unit={`${unit}(a)`} />
        <Readout label="Atmosphere" value={u(atm).toFixed(dec)} unit={`${unit}(a)`} />
        <Readout label="Gauge" value={u(gauge).toFixed(dec)} unit={`${unit}(g)`} tone={isVac ? 'warn' : 'live'} big />
        <Readout label="Vacuum" value={u(vac).toFixed(dec)} unit={unit} tone={isVac ? 'warn' : 'neutral'} />
      </div>

      <div className="px-5 pb-5">
        {isVac ? (
          <Insight tone="warn" title="The process is under vacuum">
            The process is below atmospheric pressure, so its gauge pressure is negative ({u(gauge).toFixed(dec)} {unit}(g)). A normal
            pressure gauge just sits on its stop at 0. A <b>compound gauge</b> or an <b>absolute</b> instrument is needed to see it.
          </Insight>
        ) : altitude > 500 ? (
          <Insight tone="live" title="Same process, different gauge reading">
            The absolute pressure has not changed, but at {altitude.toFixed(0)} m the atmosphere is only {u(atm).toFixed(dec)} {unit}(a). Gauge
            pressure is measured from the atmosphere, so it reads higher here than at sea level. For gas density, boiling points and
            flow calculations, use <b>absolute</b> pressure.
          </Insight>
        ) : (
          <Insight tone="live" title="Gauge = absolute − atmosphere">
            Move the process pressure below the atmosphere line to see vacuum. Then raise the site altitude, and watch which readings
            change and which don't.
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

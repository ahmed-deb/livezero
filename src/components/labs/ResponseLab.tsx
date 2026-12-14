import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Readout } from '@/components/ui/Readout';
import { LinePlot, sample } from '@/components/charts/LinePlot';
import { Insight, LabFrame } from './LabFrame';
import { ASSEMBLIES, firstOrderStep, timeToFraction, twoLagStep } from '@/engine/temperature/response';

const T0 = 50;
const T1 = 80;
const TMAX = 240;
const COLORS = [brand.live, brand.navy, brand.warn, brand.fault];

const curve = (a: (typeof ASSEMBLIES)[number]) => (t: number) =>
  a.wellTau === 0 ? firstOrderStep(t, T0, T1, a.sensorTau) : twoLagStep(t, T0, T1, a.sensorTau, a.wellTau);

function timeTo(a: (typeof ASSEMBLIES)[number], fraction: number) {
  if (a.wellTau === 0) return timeToFraction(fraction, a.sensorTau);
  const f = curve(a);
  const target = T0 + (T1 - T0) * fraction;
  let t = 0;
  while (t < 2000 && f(t) < target) t += 0.1;
  return t;
}

export default function ResponseLab() {
  const [sel, setSel] = useState(1);
  const a = ASSEMBLIES[sel];
  const t63 = timeTo(a, 0.632);
  const t90 = timeTo(a, 0.9);

  return (
    <LabFrame number="3.3" title="Response time: what the thermowell costs you" badge="process steps 50 → 80 °C at t = 0">
      <div className="p-4">
        <LinePlot
          ariaLabel="Temperature reading after a step change for different sensor assemblies"
          x={{ min: -10, max: TMAX, label: 'time (s)', ticks: [0, 40, 80, 120, 160, 200, 240] }}
          y={{ min: 45, max: 85, label: '°C', ticks: [50, 60, 70, 80] }}
          series={[
            { points: [[-10, T0], [0, T0], [0, T1], [TMAX, T1]], color: brand.mist, width: 2, dash: '5 4', label: 'Process' },
            ...ASSEMBLIES.map((x, i) => ({
              points: [[-10, T0] as [number, number], ...sample(curve(x), 0, TMAX, 200)],
              color: COLORS[i],
              width: i === sel ? 3.5 : 1.5,
              opacity: i === sel ? 1 : 0.35,
              label: x.name,
            })),
          ]}
          hLines={[{ y: T0 + 0.632 * (T1 - T0), label: '63.2 %', color: brand.steel }]}
          markers={[{ x: t63, y: T0 + 0.632 * (T1 - T0), color: COLORS[sel], label: `${t63.toFixed(0)} s` }]}
          height={300}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {ASSEMBLIES.map((x, i) => (
            <button
              key={x.name}
              type="button"
              onClick={() => setSel(i)}
              aria-pressed={i === sel}
              className={`rounded-lg px-3 py-2 text-sm ring-1 focus-visible:outline-2 focus-visible:outline-live ${i === sel ? 'bg-navy text-white ring-navy' : 'bg-white text-navy ring-mist hover:ring-live'}`}
            >
              <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i] }} />
              {x.name}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Sensor τ" value={a.sensorTau.toFixed(0)} unit="s" />
        <Readout label="Thermowell τ" value={a.wellTau ? a.wellTau.toFixed(0) : '–'} unit={a.wellTau ? 's' : undefined} />
        <Readout label="Time to 63 %" value={t63.toFixed(0)} unit="s" tone="live" big />
        <Readout label="Time to 90 %" value={t90.toFixed(0)} unit="s" />
      </div>
      <div className="px-5 pb-5">
        <Insight tone={t90 > 60 ? 'warn' : 'live'} title={t90 > 60 ? 'Slow measurement: the controller acts on old information' : 'Fast enough for most control loops'}>
          The thermowell protects the sensor from pressure, flow and corrosion, but adds mass between the process and the sensor. An air gap
          between sensor and well (a sensor that doesn't touch the bottom) is the worst case. Spring-loaded sensors and thermal paste keep
          contact. Values here are illustrative; real time constants depend on the fluid and its velocity.
        </Insight>
      </div>
    </LabFrame>
  );
}

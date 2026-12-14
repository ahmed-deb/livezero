import { useEffect, useRef, useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { LinePlot, sample } from '@/components/charts/LinePlot';
import { Insight, LabFrame, LabLabel } from './LabFrame';
import { coriolisDensity, coriolisFrequency, coriolisTimeLag, turbineFrequency, turbineKFactorShape } from '@/engine/flow/meters';

type Meter = 'turbine' | 'coriolis';
const K = 20; // pulses per litre
const QMAX = 100; // m³/h

function Turbine({ q }: { q: number }) {
  const rotor = useRef<SVGGElement>(null);
  const qRef = useRef(q);
  qRef.current = q;
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let a = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const k = turbineKFactorShape(qRef.current / QMAX);
      a += ((qRef.current / QMAX) * 720 * k * (t - last)) / 1000;
      last = t;
      rotor.current?.setAttribute('transform', `translate(300 90) rotate(${a % 360})`);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <svg viewBox="0 0 600 180" className="w-full" role="img" aria-label="Turbine flowmeter rotor">
      <rect x={20} y={40} width={560} height={100} fill="#EBF5FB" stroke={brand.navy} strokeWidth={3} />
      <g ref={rotor} transform="translate(300 90)">
        {[0, 60, 120, 180, 240, 300].map((d) => (
          <path key={d} d="M0 0 L8 -44 L-8 -44 Z" fill={brand.navySoft} transform={`rotate(${d})`} />
        ))}
        <circle r={10} fill={brand.navy} />
      </g>
      <rect x={290} y={8} width={20} height={30} fill={brand.mist} stroke={brand.navy} />
      <text x={320} y={26} fontSize={11} fill={brand.navySoft}>magnetic pick-up: one pulse per blade</text>
      <text x={40} y={165} fontSize={11} fill={brand.steel}>flow →</text>
    </svg>
  );
}

export default function MeterLab() {
  const [meter, setMeter] = useState<Meter>('turbine');
  const [q, setQ] = useState(60);
  const [mflow, setMflow] = useState(8); // kg/s
  const [rho, setRho] = useState(850);

  /* turbine */
  const kShape = turbineKFactorShape(q / QMAX);
  const fIdeal = turbineFrequency(q, K);
  const fReal = fIdeal * kShape;
  const qShown = (fReal * 3600) / (K * 1000);
  const tErr = q > 0 ? ((qShown - q) / q) * 100 : 0;

  /* coriolis */
  const lagUs = coriolisTimeLag(mflow, 2.5);
  const fTube = coriolisFrequency(rho);
  const rhoMeas = coriolisDensity(fTube);
  const volM3h = (mflow / rhoMeas) * 3600;
  const lagPhase = (lagUs / 1e6) * fTube * 2 * Math.PI * 250; // exaggerated for display

  return (
    <LabFrame number="4.3" title="Turbine and Coriolis flowmeters" badge={meter === 'turbine' ? `K-factor ${K} pulses/L` : 'direct mass flow + density'}>
      <div className="border-b border-cloud px-5 pt-4 pb-3">
        <Segmented label="Meter" value={meter} onChange={setMeter} options={[{ value: 'turbine', label: 'Turbine' }, { value: 'coriolis', label: 'Coriolis' }]} />
      </div>
      {meter === 'turbine' ? (
        <>
          <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
            <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
              <Turbine q={q} />
              <LabLabel>Real K-factor across the range (linear range ≈ 10–100 %)</LabLabel>
              <LinePlot
                ariaLabel="Turbine K-factor against flow"
                x={{ min: 0, max: 100, label: 'Flow (% of max)' }}
                y={{ min: 0.88, max: 1.04, label: 'K / K nominal', ticks: [0.9, 0.95, 1.0] }}
                series={[{ points: sample((f) => turbineKFactorShape(f / 100) || NaN, 3.1, 100, 160).filter(([, y]) => !Number.isNaN(y)), color: brand.navy }]}
                hBands={[{ from: 0.995, to: 1.005, color: brand.ok, label: '±0.5 %' }]}
                markers={q / QMAX >= 0.03 ? [{ x: (q / QMAX) * 100, y: kShape, color: brand.live }] : []}
                height={190}
              />
            </div>
            <div className="flex flex-col gap-4 p-5">
              <Slider label="Actual flow" value={q} min={0} max={QMAX} step={0.5} decimals={1} unit="m³/h" onChange={setQ} />
              <p className="text-sm text-navy-soft">
                Flow = frequency ÷ K-factor. The meter counts blades passing the pick-up: each pulse is a fixed volume (1/{K} L).
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
            <Readout label="Pulse frequency" value={fReal.toFixed(1)} unit="Hz" tone="live" big />
            <Readout label="Indicated flow" value={qShown.toFixed(2)} unit="m³/h" />
            <Readout label="Error" value={(tErr >= 0 ? '+' : '') + tErr.toFixed(2)} unit="%" tone={Math.abs(tErr) > 0.5 ? 'fault' : 'ok'} />
            <Readout label="Volume per pulse" value={(1000 / K).toFixed(0)} unit="mL" />
          </div>
          <div className="px-5 pb-5">
            <Insight tone={q / QMAX < 0.1 ? 'warn' : 'live'} title={q / QMAX < 0.03 ? 'Rotor stalled' : q / QMAX < 0.1 ? 'Below the linear range' : 'Accurate and repeatable'}>
              Turbines are excellent for clean, low-viscosity liquids and gases, and are common for custody transfer of refined products. They
              need straight pipe upstream (or a flow conditioner), a strainer to protect the bearings, and a minimum flow. Viscosity changes
              shift the K-factor.
            </Insight>
          </div>
        </>
      ) : (
        <>
          <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
            <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
              <LabLabel>Pick-off signals: the outlet lags the inlet in proportion to mass flow (lag exaggerated)</LabLabel>
              <LinePlot
                ariaLabel="Inlet and outlet pick-off sine waves"
                x={{ min: 0, max: 4 * Math.PI, ticks: [], label: 'time →' }}
                y={{ min: -1.3, max: 1.3, ticks: [-1, 0, 1] }}
                series={[
                  { points: sample((t) => Math.sin(t), 0, 4 * Math.PI, 200), color: brand.navy, label: 'Inlet pick-off' },
                  { points: sample((t) => Math.sin(t - lagPhase), 0, 4 * Math.PI, 200), color: brand.warn, label: 'Outlet pick-off' },
                ]}
                legend
                height={200}
              />
              <LabLabel>Tube frequency drops as density rises</LabLabel>
              <LinePlot
                ariaLabel="Tube frequency against fluid density"
                x={{ min: 0, max: 1500, label: 'Density (kg/m³)' }}
                y={{ min: 60, max: 125, label: 'Hz' }}
                series={[{ points: sample((r) => coriolisFrequency(r), 0, 1500, 80), color: brand.navy }]}
                markers={[{ x: rho, y: fTube, color: brand.live, label: `${fTube.toFixed(1)} Hz` }]}
                height={180}
              />
            </div>
            <div className="flex flex-col gap-4 p-5">
              <Slider label="Mass flow" value={mflow} min={0} max={20} step={0.1} decimals={1} unit="kg/s" onChange={setMflow} />
              <Slider label="Fluid density" value={rho} min={1} max={1500} step={1} decimals={0} unit="kg/m³" onChange={setRho} />
              <p className="text-sm text-navy-soft">
                The tubes vibrate at their natural frequency. Flowing mass twists them slightly (Coriolis force), so the two ends move out of step.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
            <Readout label="Time lag" value={lagUs.toFixed(1)} unit="µs" tone="live" big />
            <Readout label="Mass flow" value={mflow.toFixed(2)} unit="kg/s" />
            <Readout label="Density (from frequency)" value={rhoMeas.toFixed(0)} unit="kg/m³" />
            <Readout label="Volume flow = ṁ/ρ" value={rhoMeas > 1 ? volM3h.toFixed(1) : '–'} unit="m³/h" />
          </div>
          <div className="px-5 pb-5">
            <Insight tone="live" title="Mass flow and density, directly">
              A Coriolis meter measures mass flow directly, independent of viscosity and flow profile, and density from the tube frequency. It
              calculates volume flow and temperature too. Limits: cost, pressure drop, large line sizes, and gas bubbles in liquids (two-phase
              flow upsets the vibration).
            </Insight>
          </div>
        </>
      )}
    </LabFrame>
  );
}

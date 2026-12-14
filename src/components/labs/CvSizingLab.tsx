import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { Insight, LabFrame, LabLabel } from './LabFrame';
import { GLOBE_CV, sizeLiquid, travelForCv } from '@/engine/valves/sizing';
import { waterVapourPressure } from '@/engine/valves/cavitation';

const STYLES = { globe: { FL: 0.9, label: 'Globe' }, ball: { FL: 0.6, label: 'Ball (full bore)' }, butterfly: { FL: 0.7, label: 'Butterfly' } } as const;
type Style = keyof typeof STYLES;

export default function CvSizingLab() {
  const [q, setQ] = useState(60);
  const [p1, setP1] = useState(8);
  const [p2, setP2] = useState(5);
  const [tC, setTC] = useState(25);
  const [style, setStyle] = useState<Style>('globe');
  const pv = waterVapourPressure(tC);
  const FL = STYLES[style].FL;
  const p2c = Math.min(p2, p1 - 0.05);
  const r = sizeLiquid({ qM3h: q, p1Bar: p1, p2Bar: p2c, sg: 1, pvBar: pv, pcBar: 221, FL });

  return (
    <LabFrame number="6.2" title="Cv sizing for a water control valve" badge="Kv = Q·√(SG/ΔP) · Cv = 1.156·Kv">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-5 lg:border-r lg:border-b-0">
          <LabLabel>Candidate globe valves (equal %, typical rated Cv): travel needed for {r.cv.toFixed(1)} Cv</LabLabel>
          <ul className="space-y-2">
            {GLOBE_CV.map((v) => {
              const travel = travelForCv(r.cv, v.cv);
              const tooSmall = r.cv > v.cv;
              const good = !tooSmall && travel >= 0.2 && travel <= 0.8;
              return (
                <li key={v.size} className="grid grid-cols-[60px_70px_1fr_80px] items-center gap-3 text-sm">
                  <span className="font-mono font-semibold text-navy">{v.size}</span>
                  <span className="font-mono text-steel">Cv {v.cv}</span>
                  <span className="relative h-5 overflow-hidden rounded bg-cloud">
                    <span className="absolute inset-y-0 left-[20%] w-[60%] bg-ok/15" />
                    <span
                      className="absolute inset-y-0 left-0 rounded"
                      style={{ width: `${tooSmall ? 100 : Math.max(travel * 100, 2)}%`, background: tooSmall ? brand.fault : good ? brand.live : brand.warn }}
                    />
                  </span>
                  <span className={`font-mono text-xs ${tooSmall ? 'text-fault' : good ? 'text-ok' : 'text-[#b9740a]'}`}>
                    {tooSmall ? 'too small' : `${(travel * 100).toFixed(0)} %`}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-steel">Green band = 20–80 % travel, where control is good. Values are illustrative; always size with the vendor's software and rated Cv data.</p>
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Slider label="Flow" value={q} min={1} max={300} step={1} decimals={0} unit="m³/h" onChange={setQ} />
          <Slider label="Inlet pressure P1" value={p1} min={1.5} max={30} step={0.1} decimals={1} unit="bar(a)" onChange={setP1} />
          <Slider label="Outlet pressure P2" value={p2} min={0.05} max={29} step={0.05} unit="bar(a)" onChange={setP2} />
          <Slider label="Water temperature" value={tC} min={5} max={99} step={1} decimals={0} unit="°C" onChange={setTC} hint={`Vapour pressure ${pv.toFixed(3)} bar(a)`} />
          <Segmented label="Valve style (sets FL)" value={style} onChange={setStyle} options={(Object.keys(STYLES) as Style[]).map((s) => ({ value: s, label: STYLES[s].label.split(' ')[0] }))} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="ΔP across valve" value={r.dp.toFixed(2)} unit="bar" />
        <Readout label="Choked ΔP limit" value={r.dpChoked.toFixed(2)} unit="bar" tone={r.choked ? 'fault' : 'neutral'} />
        <Readout label="Kv required" value={r.kv.toFixed(1)} />
        <Readout label="Cv required" value={r.cv.toFixed(1)} tone="live" big />
      </div>
      <div className="px-5 pb-5">
        {r.choked ? (
          <Insight tone="fault" title="Choked flow: extra ΔP doesn't add flow">
            ΔP ({r.dp.toFixed(2)} bar) is above the choked limit FL²·(P1 − FF·Pv) = {r.dpChoked.toFixed(2)} bar. The vena contracta is full of
            vapour bubbles; flow stops increasing and the valve cavitates (or flashes) severely. The size is calculated with the choked ΔP. Look
            at anti-cavitation trim, a higher-FL valve style, or staging the pressure drop (Lesson 6.3).
          </Insight>
        ) : (
          <Insight tone="live" title={`Required Cv = ${r.cv.toFixed(1)}`}>
            Choose a valve that passes this between about 20 % and 80 % travel. Too big, and it controls with the plug just off the seat (poor
            control, seat erosion). Too small, and it runs wide open with no room to increase flow. Size for normal, maximum and minimum
            flow, not just one point.
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

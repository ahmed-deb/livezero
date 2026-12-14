import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { LinePlot, sample } from '@/components/charts/LinePlot';
import { Insight, LabFrame, LabLabel } from './LabFrame';
import { emf, tcReading, type ExtensionWire, type TcType } from '@/engine/temperature/thermocouple';

export default function ThermocoupleLab() {
  const [type, setType] = useState<TcType>('K');
  const [hot, setHot] = useState(450);
  const [head, setHead] = useState(70);
  const [panel, setPanel] = useState(25);
  const [ext, setExt] = useState<ExtensionWire>('tc');
  const [cjc, setCjc] = useState<'on' | 'off'>('on');
  const r = tcReading({ type, hotC: hot, headC: head, panelC: panel, extension: ext, cjc: cjc === 'on' });
  const err = r.reading - hot;
  const ok = Math.abs(err) < 2;
  const tMax = type === 'K' ? 1200 : 750;

  return (
    <LabFrame number="3.2" title="Thermocouples & cold-junction compensation" badge={`Type ${type} · NIST ITS-90`}>
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
          <svg viewBox="0 0 620 180" className="w-full" role="img" aria-label="Thermocouple circuit from hot junction to transmitter">
            {/* process */}
            <rect x={10} y={40} width={110} height={100} rx={8} fill="#FDEBD0" stroke={brand.navy} strokeWidth={2} />
            <text x={65} y={30} textAnchor="middle" fontSize={11.5} fontWeight={600} fill={brand.navy}>Process {hot} °C</text>
            <circle cx={95} cy={90} r={6} fill={brand.fault} />
            <text x={65} y={158} textAnchor="middle" fontSize={10.5} fill={brand.navySoft}>hot junction</text>
            {/* TC wires to head */}
            <line x1={95} x2={230} y1={85} y2={85} stroke={brand.warn} strokeWidth={4} />
            <line x1={95} x2={230} y1={95} y2={95} stroke={brand.live} strokeWidth={4} />
            <text x={160} y={75} textAnchor="middle" fontSize={10.5} fill={brand.navySoft}>thermocouple</text>
            {/* head */}
            <rect x={230} y={60} width={70} height={60} rx={10} fill={brand.mist} stroke={brand.navy} strokeWidth={2} />
            <text x={265} y={52} textAnchor="middle" fontSize={11} fontWeight={600} fill={brand.navy}>Head {head} °C</text>
            {ext === 'copper' && <circle cx={300} cy={90} r={6} fill={brand.fault} />}
            {/* extension */}
            <line x1={300} x2={480} y1={85} y2={85} stroke={ext === 'tc' ? brand.warn : '#B9770E'} strokeWidth={4} />
            <line x1={300} x2={480} y1={95} y2={95} stroke={ext === 'tc' ? brand.live : '#B9770E'} strokeWidth={4} />
            <text x={390} y={75} textAnchor="middle" fontSize={10.5} fill={ext === 'tc' ? brand.navySoft : brand.fault} fontWeight={ext === 'tc' ? 400 : 600}>
              {ext === 'tc' ? 'TC extension cable' : 'ordinary copper cable!'}
            </text>
            {/* panel / transmitter */}
            <rect x={480} y={45} width={130} height={95} rx={10} fill={brand.navySoft} />
            <text x={545} y={36} textAnchor="middle" fontSize={11} fontWeight={600} fill={brand.navy}>Panel {panel} °C</text>
            {ext === 'tc' && <circle cx={480} cy={90} r={6} fill={brand.fault} />}
            <text x={545} y={72} textAnchor="middle" fontSize={11} fill={brand.mist}>TT · CJC {cjc}</text>
            <text x={545} y={92} textAnchor="middle" fontSize={11} fill={brand.mist} fontFamily="IBM Plex Mono, monospace">
              {r.mV.toFixed(3)} mV
            </text>
            <text x={545} y={118} textAnchor="middle" fontSize={15} fill={brand.live} fontFamily="IBM Plex Mono, monospace">
              {r.reading.toFixed(1)} °C
            </text>
            <text x={310} y={170} textAnchor="middle" fontSize={10.5} fill={brand.fault}>
              ● = where the thermocouple metals meet copper (the real cold junction): {r.realColdJunctionC} °C
            </text>
          </svg>
          <LabLabel>EMF curve: the voltage depends on BOTH junction temperatures</LabLabel>
          <LinePlot
            ariaLabel="Thermocouple emf against temperature"
            x={{ min: 0, max: tMax, label: 'Temperature (°C)' }}
            y={{ min: 0, max: emf(type, tMax) * 1.05, label: 'mV' }}
            series={[{ points: sample((x) => emf(type, x), 0, tMax, 120), color: brand.navy }]}
            markers={[
              { x: hot, y: emf(type, hot), color: brand.fault, label: 'hot' },
              { x: r.realColdJunctionC, y: emf(type, r.realColdJunctionC), color: brand.warn, label: 'cold' },
            ]}
            height={200}
          />
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Segmented label="Type" value={type} onChange={setType} options={[{ value: 'K', label: 'Type K' }, { value: 'J', label: 'Type J' }]} />
          <Slider label="Process (hot junction)" value={hot} min={0} max={tMax} step={1} decimals={0} unit="°C" onChange={setHot} />
          <Slider label="Head temperature" value={head} min={0} max={150} step={1} decimals={0} unit="°C" onChange={setHead} />
          <Slider label="Panel temperature" value={panel} min={0} max={60} step={1} decimals={0} unit="°C" onChange={setPanel} />
          <Segmented label="Cable head → panel" value={ext} onChange={setExt} options={[{ value: 'tc', label: 'TC extension' }, { value: 'copper', label: 'Copper' }]} />
          <Segmented label="Cold-junction compensation" value={cjc} onChange={setCjc} options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="True" value={hot.toFixed(1)} unit="°C" />
        <Readout label="Indicated" value={r.reading.toFixed(1)} unit="°C" tone="live" big />
        <Readout label="Error" value={(err >= 0 ? '+' : '') + err.toFixed(1)} unit="°C" tone={ok ? 'ok' : 'fault'} />
        <Readout label="EMF at transmitter" value={r.mV.toFixed(3)} unit="mV" />
      </div>
      <div className="px-5 pb-5">
        {cjc === 'off' ? (
          <Insight tone="fault" title="No CJC: the reading is low by about the cold-junction temperature">
            A thermocouple measures the <b>difference</b> between its hot and cold junctions. Without compensation, the transmitter assumes the
            cold junction is at 0 °C. Every degree of panel temperature is lost from the reading.
          </Insight>
        ) : ext === 'copper' ? (
          <Insight tone="fault" title="Wrong cable: the cold junction moved to the hot head">
            The thermocouple metals end at the head, so the real cold junction is at {head} °C. But the transmitter compensates for its own
            terminals at {panel} °C. The difference ({head - panel} °C) becomes error. Always use the matching <b>extension or compensating
            cable</b> (with the right colour code) all the way to the transmitter.
          </Insight>
        ) : (
          <Insight tone="ok" title="Correct installation">
            TC extension cable carries the thermocouple circuit all the way to the transmitter terminals. The transmitter measures its own
            terminal temperature and adds back the missing emf. Now try the copper cable with a hot head.
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

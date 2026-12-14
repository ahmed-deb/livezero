import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { LinePlot, sample } from '@/components/charts/LinePlot';
import { Insight, LabFrame, LabLabel } from './LabFrame';
import { BLOCKING_DISTANCE, reportedLevel, type Tech } from '@/engine/level/tof';

const H = 10; // tank reference height, m
const OBSTRUCTION = 3.2; // m from gauge: a ladder rung / agitator

export default function TofLab() {
  const [tech, setTech] = useState<Tech>('ultrasonic');
  const [level, setLevel] = useState(4);
  const [vapourC, setVapourC] = useState(55);
  const [comp, setComp] = useState<'on' | 'off'>('off');
  const [foam, setFoam] = useState<'no' | 'yes'>('no');
  const [mapped, setMapped] = useState<'no' | 'yes'>('no');

  const r = reportedLevel({ tech, tankHeight: H, trueLevel: level, vapourC, sensorC: vapourC, tempCompensation: comp === 'on' });
  const dTrue = H - level;
  const blocking = BLOCKING_DISTANCE[tech];
  const surfaceAmp = foam === 'yes' ? (tech === 'ultrasonic' ? 0.12 : 0.55) : tech === 'ultrasonic' ? 0.8 : 0.9;
  const threshold = 0.3;
  const obstructionAmp = 0.45;
  const lostEcho = surfaceAmp < threshold || dTrue < blocking;
  const picksObstruction = mapped === 'no' && obstructionAmp > surfaceAmp && OBSTRUCTION < r.distance;
  const reported = lostEcho ? NaN : picksObstruction ? H - OBSTRUCTION : r.reported;
  const err = (reported - level) * 1000;

  const echo = (d: number) =>
    surfaceAmp * Math.exp(-(((d - r.distance) / 0.12) ** 2)) +
    obstructionAmp * Math.exp(-(((d - OBSTRUCTION) / 0.1) ** 2)) +
    (d < blocking ? 1.2 * (1 - d / blocking) : 0) +
    0.04;

  const timeText = tech === 'radar' ? `${(r.echoTimeS * 1e9).toFixed(1)} ns` : `${(r.echoTimeS * 1e3).toFixed(2)} ms`;

  return (
    <LabFrame number="5.2" title="Radar & ultrasonic: time of flight" badge="distance = speed × time / 2">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
          <svg viewBox="0 0 560 230" className="w-full" role="img" aria-label="Tank with top-mounted level gauge">
            <rect x={150} y={30} width={240} height={190} rx={10} fill={brand.white} stroke={brand.navy} strokeWidth={3} />
            <rect x={153} y={217 - level * 18.7} width={234} height={level * 18.7} fill="#5DADE2" />
            {foam === 'yes' && <rect x={153} y={208 - level * 18.7} width={234} height={10} fill="#FDFEFE" stroke={brand.mist} strokeDasharray="2 2" />}
            <rect x={250} y={10} width={40} height={24} rx={4} fill={brand.navySoft} />
            <text x={270} y={26} textAnchor="middle" fontSize={10} fill={brand.white}>
              {tech === 'radar' ? 'LT radar' : 'LT US'}
            </text>
            <line x1={270} x2={270} y1={34} y2={217 - level * 18.7} stroke={tech === 'radar' ? brand.fault : brand.warn} strokeWidth={2} strokeDasharray="4 4" />
            <rect x={300} y={30 + OBSTRUCTION * 18.7 - 2} width={86} height={5} fill={brand.steel} />
            <text x={392} y={30 + OBSTRUCTION * 18.7 + 4} fontSize={10.5} fill={brand.steel}>ladder rung</text>
            <text x={140} y={217 - level * 18.7 + 4} textAnchor="end" fontSize={11} fill={brand.navy} fontFamily="IBM Plex Mono, monospace">
              {level.toFixed(2)} m
            </text>
            <text x={400} y={120} fontSize={11} fill={brand.navySoft}>vapour {vapourC} °C</text>
          </svg>
          <LabLabel>Echo curve (what the gauge "hears")</LabLabel>
          <LinePlot
            ariaLabel="Echo amplitude against distance"
            x={{ min: 0, max: H, label: 'Distance from gauge (m)' }}
            y={{ min: 0, max: 1.3, ticks: [0, 0.5, 1] }}
            series={[{ points: sample(echo, 0, H, 400), color: brand.navy, width: 2 }]}
            vBands={[{ from: 0, to: blocking, color: brand.fault, label: 'blocking', opacity: 0.12 }]}
            hLines={[{ y: threshold, label: 'detection threshold', color: brand.warn }]}
            vLines={lostEcho ? [] : [{ x: H - reported, label: 'chosen echo', color: brand.live, dash: '2 2' }]}
            height={200}
          />
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Segmented label="Technology" value={tech} onChange={setTech} options={[{ value: 'ultrasonic', label: 'Ultrasonic' }, { value: 'radar', label: 'Radar' }]} />
          <Slider label="Actual level" value={level} min={0} max={H - 0.05} step={0.01} unit="m" onChange={setLevel} />
          <Slider label="Vapour temperature" value={vapourC} min={-10} max={90} step={1} decimals={0} unit="°C" onChange={setVapourC} />
          {tech === 'ultrasonic' && (
            <Segmented label="Temperature compensation" value={comp} onChange={setComp} options={[{ value: 'off', label: 'Off (20 °C)' }, { value: 'on', label: 'On' }]} />
          )}
          <Segmented label="Foam on surface" value={foam} onChange={setFoam} options={[{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes' }]} />
          <Segmented label="False-echo mapping" value={mapped} onChange={setMapped} options={[{ value: 'no', label: 'Not done' }, { value: 'yes', label: 'Done' }]} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Echo time" value={timeText} mono />
        <Readout label="Reported level" value={Number.isNaN(reported) ? 'LOST' : reported.toFixed(3)} unit={Number.isNaN(reported) ? undefined : 'm'} tone={Number.isNaN(reported) || Math.abs(err) > 20 ? 'fault' : 'live'} big />
        <Readout label="Error" value={Number.isNaN(err) ? '–' : `${err >= 0 ? '+' : ''}${err.toFixed(0)}`} unit={Number.isNaN(err) ? undefined : 'mm'} tone={Math.abs(err) > 20 ? 'fault' : 'ok'} />
        <Readout label="Surface echo" value={(surfaceAmp * 100).toFixed(0)} unit="%" />
      </div>
      <div className="px-5 pb-5">
        {lostEcho ? (
          <Insight tone="fault" title="Lost echo">
            {dTrue < blocking
              ? 'The surface is inside the blocking distance, too close to the gauge to measure. Mount it higher, or keep the maximum level lower.'
              : 'Foam absorbs the sound pulse. The surface echo is below the detection threshold. Radar copes better with light foam; heavy foam needs guided-wave radar or another principle.'}
          </Insight>
        ) : picksObstruction ? (
          <Insight tone="fault" title="The gauge locked on to the ladder rung">
            The obstruction's echo is stronger than the surface's, so the gauge reports the rung. Run a <b>false-echo mapping</b> with the tank
            empty or low: the gauge learns where the fixed obstacles are and ignores them.
          </Insight>
        ) : tech === 'ultrasonic' && comp === 'off' && Math.abs(err) > 20 ? (
          <Insight tone="warn" title={`Speed of sound changed: ${err.toFixed(0)} mm error`}>
            Sound travels faster in warm air. The gauge assumes 20 °C, so the echo returns "too early" and the level reads high. Built-in
            temperature compensation fixes most of this, but it measures at the sensor, not throughout the vapour space.
          </Insight>
        ) : (
          <Insight tone="live" title={tech === 'radar' ? 'Radar: unaffected by temperature' : 'Compensated ultrasonic'}>
            {tech === 'radar'
              ? 'Microwaves travel at the speed of light, which barely changes with vapour temperature or pressure. The echo returns in nanoseconds. Radar is the standard for storage tanks and most process vessels.'
              : 'With temperature compensation on, the speed of sound is corrected. Ultrasonic is cheap and non-contact: good for water, wastewater and open channels.'}
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

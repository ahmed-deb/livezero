import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Segmented } from '@/components/ui/Segmented';
import { Insight, LabFrame } from './LabFrame';

type Service = 'liquid' | 'gas' | 'steam';
type Position = 'above' | 'below';

const VERDICT: Record<Service, Record<Position, { ok: boolean; title: string; body: string }>> = {
  liquid: {
    below: { ok: true, title: 'Correct: transmitter BELOW the tap', body: 'Any gas bubbles rise back into the pipe, and the impulse line stays full of liquid. Tap on the side of the pipe (not the top, where gas collects; not the bottom, where dirt settles).' },
    above: { ok: false, title: 'Gas gets trapped', body: 'Bubbles rise into the impulse line and get stuck at the high point. Gas pockets create an unknown, changing liquid column, so the reading drifts and jumps.' },
  },
  gas: {
    above: { ok: true, title: 'Correct: transmitter ABOVE the tap', body: 'Any condensate drains back into the pipe, and the impulse line stays full of gas. Tap on the top or upper side of the pipe.' },
    below: { ok: false, title: 'Condensate collects', body: 'Liquid condenses and runs down into the transmitter. The liquid column adds an error that changes as the line fills, and it can freeze in winter.' },
  },
  steam: {
    below: { ok: true, title: 'Correct: transmitter BELOW, with filled legs', body: 'Steam condenses in the line, which is filled with water. The water protects the transmitter from steam temperature. For DP, both legs must have exactly the same water height (condensate pots / seal pots), or a constant error appears.' },
    above: { ok: false, title: 'Live steam reaches the transmitter', body: 'Condensate drains away, so hot steam reaches the sensor. That is often far above its temperature limit. The line keeps changing between steam and water, so the reading is unstable.' },
  },
};

export default function ImpulseLineLab() {
  const [service, setService] = useState<Service>('liquid');
  const [pos, setPos] = useState<Position>('below');
  const v = VERDICT[service][pos];
  const txY = pos === 'above' ? 40 : 230;
  const lineColor = service === 'gas' ? brand.mist : service === 'liquid' ? '#5DADE2' : '#5DADE2';
  const problemColor = service === 'liquid' ? brand.white : '#5DADE2';

  return (
    <LabFrame number="2.6" title="Impulse lines: where should the transmitter go?" badge="liquid · gas · steam">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
          <svg viewBox="0 0 460 300" className="w-full" role="img" aria-label={`${service} service, transmitter ${pos} the tap`}>
            <rect x={20} y={130} width={240} height={40} fill={service === 'gas' ? '#EAF2F8' : service === 'steam' ? '#F4F6F7' : '#AED6F1'} stroke={brand.navy} strokeWidth={2.5} />
            <text x={30} y={122} fontSize={12} fontWeight={600} fill={brand.navy}>
              {service === 'liquid' ? 'Liquid line' : service === 'gas' ? 'Gas line' : 'Steam line'}
            </text>
            {/* impulse line */}
            <path d={`M240 150 H320 V${txY + 25} H350`} fill="none" stroke={brand.navy} strokeWidth={9} />
            <path d={`M240 150 H320 V${txY + 25} H350`} fill="none" stroke={service === 'steam' && pos === 'below' ? '#5DADE2' : lineColor} strokeWidth={5} />
            {!v.ok && (
              <g>
                {service === 'liquid' && <circle cx={320} cy={txY + 30} r={6} fill={problemColor} stroke={brand.navy} />}
                {service === 'liquid' && <circle cx={320} cy={txY + 46} r={4} fill={problemColor} stroke={brand.navy} />}
                {service === 'gas' && <rect x={316} y={txY} width={8} height={25} fill={problemColor} />}
                {service === 'steam' && (
                  <text x={360} y={txY + 70} fontSize={11} fontWeight={600} fill={brand.fault}>
                    steam at the sensor
                  </text>
                )}
              </g>
            )}
            {service === 'steam' && pos === 'below' && (
              <g>
                <rect x={300} y={140} width={40} height={22} rx={4} fill={brand.mist} stroke={brand.navy} />
                <text x={320} y={132} textAnchor="middle" fontSize={10} fill={brand.navySoft}>condensate pot</text>
              </g>
            )}
            <rect x={350} y={txY} width={60} height={50} rx={8} fill={v.ok ? brand.navySoft : brand.fault} />
            <text x={380} y={txY + 30} textAnchor="middle" fontSize={12} fill={brand.white} fontWeight={600}>
              PT
            </text>
            <text x={230} y={290} textAnchor="middle" fontSize={11} fill={brand.steel}>
              slope impulse lines continuously (≈ 1:10), no dips or humps
            </text>
          </svg>
        </div>
        <div className="flex flex-col gap-5 p-5">
          <Segmented
            label="Process"
            value={service}
            onChange={setService}
            options={[
              { value: 'liquid', label: 'Liquid' },
              { value: 'gas', label: 'Gas' },
              { value: 'steam', label: 'Steam' },
            ]}
          />
          <Segmented
            label="Transmitter position"
            value={pos}
            onChange={setPos}
            options={[
              { value: 'above', label: 'Above tap' },
              { value: 'below', label: 'Below tap' },
            ]}
          />
        </div>
      </div>
      <div className="p-5">
        <Insight tone={v.ok ? 'ok' : 'fault'} title={v.title}>
          {v.body}
        </Insight>
      </div>
    </LabFrame>
  );
}

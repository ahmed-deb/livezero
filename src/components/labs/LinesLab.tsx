import { useMemo, useState, type ReactElement } from 'react';
import { brand } from '@/components/brand/tokens';
import { Insight, LabButton, LabFrame, LabLabel } from './LabFrame';

interface LineType {
  id: string;
  name: string;
  use: string;
  draw: (y: number) => ReactElement;
}

const W = 260;
const stroke = { stroke: brand.navy, strokeWidth: 2, fill: 'none' } as const;

const LINES: LineType[] = [
  {
    id: 'process',
    name: 'Process line',
    use: 'Main process piping',
    draw: (y) => <line x1={10} x2={W - 10} y1={y} y2={y} stroke={brand.navy} strokeWidth={4} />,
  },
  {
    id: 'connection',
    name: 'Instrument supply / process connection',
    use: 'Impulse line from the process to an instrument, or instrument air supply',
    draw: (y) => <line x1={10} x2={W - 10} y1={y} y2={y} {...stroke} strokeWidth={1.5} />,
  },
  {
    id: 'pneumatic',
    name: 'Pneumatic signal',
    use: '3–15 psi (0.2–1.0 bar) air signal, e.g. I/P converter to valve actuator',
    draw: (y) => (
      <g>
        <line x1={10} x2={W - 10} y1={y} y2={y} {...stroke} />
        {[60, 130, 200].map((x) => (
          <g key={x}>
            <line x1={x - 4} x2={x + 2} y1={y + 7} y2={y - 7} {...stroke} />
            <line x1={x + 4} x2={x + 10} y1={y + 7} y2={y - 7} {...stroke} />
          </g>
        ))}
      </g>
    ),
  },
  {
    id: 'electric',
    name: 'Electric signal',
    use: '4–20 mA or other wired electrical signal',
    draw: (y) => <line x1={10} x2={W - 10} y1={y} y2={y} {...stroke} strokeDasharray="10 6" />,
  },
  {
    id: 'hydraulic',
    name: 'Hydraulic signal',
    use: 'Oil-pressure signal, e.g. to a hydraulic actuator',
    draw: (y) => (
      <g>
        <line x1={10} x2={W - 10} y1={y} y2={y} {...stroke} />
        {[60, 130, 200].map((x) => (
          <path key={x} d={`M${x} ${y - 9} V${y} H${x + 8}`} {...stroke} />
        ))}
      </g>
    ),
  },
  {
    id: 'capillary',
    name: 'Capillary tube',
    use: 'Filled system, e.g. diaphragm seal or filled thermal system',
    draw: (y) => (
      <g>
        <line x1={10} x2={W - 10} y1={y} y2={y} {...stroke} />
        {[60, 130, 200].map((x) => (
          <g key={x}>
            <line x1={x - 6} x2={x + 6} y1={y - 6} y2={y + 6} {...stroke} />
            <line x1={x - 6} x2={x + 6} y1={y + 6} y2={y - 6} {...stroke} />
          </g>
        ))}
      </g>
    ),
  },
  {
    id: 'data',
    name: 'Data link / software link',
    use: 'Fieldbus, HART-IP or internal DCS/PLC connection',
    draw: (y) => (
      <g>
        <line x1={10} x2={W - 10} y1={y} y2={y} {...stroke} />
        {[50, 100, 150, 200].map((x) => (
          <circle key={x} cx={x} cy={y} r={5} fill={brand.white} stroke={brand.navy} strokeWidth={2} />
        ))}
      </g>
    ),
  },
  {
    id: 'wireless',
    name: 'Electromagnetic / wireless (not guided)',
    use: 'Radio (e.g. WirelessHART), or a sonic signal',
    draw: (y) => (
      <path
        d={`M10 ${y} ${Array.from({ length: 12 }, (_, i) => `q ${10} ${i % 2 ? 10 : -10} ${20} 0`).join(' ')}`}
        {...stroke}
      />
    ),
  },
];

function shuffle<T>(arr: T[], seed: number): T[] {
  const a = arr.slice();
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function LinesLab() {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const order = useMemo(() => shuffle(LINES, 7), []);
  const target = order[round % order.length];
  const options = useMemo(() => shuffle([target, ...shuffle(LINES.filter((l) => l.id !== target.id), round + 3).slice(0, 3)], round + 11), [target, round]);

  const choose = (id: string) => {
    if (picked) return;
    setPicked(id);
    setScore((s) => ({ right: s.right + (id === target.id ? 1 : 0), total: s.total + 1 }));
  };

  return (
    <LabFrame number="1.2" title="Signal lines: read the connections" badge="ISA-5.1 line symbols">
      <div className="grid gap-0 lg:grid-cols-2">
        <div className="border-b border-cloud p-5 lg:border-r lg:border-b-0">
          <LabLabel>Reference</LabLabel>
          <ul className="space-y-2">
            {LINES.map((l) => (
              <li key={l.id} className="grid grid-cols-[130px_1fr] items-center gap-3">
                <svg viewBox={`0 0 ${W} 30`} className="w-full" aria-hidden="true">
                  {l.draw(15)}
                </svg>
                <span className="text-sm">
                  <b className="text-navy">{l.name}</b>
                  <span className="block text-xs text-steel">{l.use}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="p-5">
          <LabLabel>
            Quiz · score {score.right}/{score.total}
          </LabLabel>
          <p className="text-navy">What does this line mean?</p>
          <div className="my-4 rounded-xl bg-cloud p-4">
            <svg viewBox={`0 0 ${W} 40`} className="w-full" role="img" aria-label="Line to identify">
              {target.draw(20)}
            </svg>
          </div>
          <div className="grid gap-2">
            {options.map((o) => {
              const state = !picked ? 'idle' : o.id === target.id ? 'right' : o.id === picked ? 'wrong' : 'idle';
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => choose(o.id)}
                  className={[
                    'rounded-lg px-4 py-2.5 text-left text-sm ring-1 transition focus-visible:outline-2 focus-visible:outline-live',
                    state === 'right' ? 'bg-ok/15 ring-ok' : state === 'wrong' ? 'bg-fault/10 ring-fault' : 'bg-white ring-mist hover:ring-live',
                  ].join(' ')}
                >
                  {o.name}
                </button>
              );
            })}
          </div>
          {picked && (
            <div className="mt-4 flex flex-col gap-3">
              <Insight tone={picked === target.id ? 'ok' : 'fault'} title={picked === target.id ? 'Correct ✓' : `It's a ${target.name.toLowerCase()}`}>
                {target.use}.
              </Insight>
              <LabButton
                onClick={() => {
                  setRound((r) => r + 1);
                  setPicked(null);
                }}
              >
                Next line →
              </LabButton>
            </div>
          )}
          <p className="mt-4 text-xs text-steel">Companies sometimes use their own variations. Always check the legend sheet at the start of the P&amp;ID set.</p>
        </div>
      </div>
    </LabFrame>
  );
}

import { useMemo, useState, type KeyboardEvent } from 'react';
import { brand } from '@/components/brand/tokens';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { Insight, LabButton, LabFrame, LabLabel } from './LabFrame';
import {
  IN_SERVICE,
  ISOLATED_VENTED,
  PUT_IN_SERVICE,
  TAKE_OUT_OF_SERVICE,
  ZERO_CHECK,
  solveManifold,
  type Hazard,
  type ManifoldPressures,
  type Step,
  type Valve,
  type ValveState,
} from '@/engine/pressure/manifold';
import { clamp, pvToMa } from '@/engine/signals/scaling';

/* ------------------------------------------------------------------ */
/* Scenario                                                            */
/* ------------------------------------------------------------------ */

const PROCESS = { hiBar: 20.25, loBar: 20.0 }; // 20 bar static, 250 mbar DP across an orifice
const DP_RANGE_MBAR = { lrv: 0, urv: 250 };
const DP_LIMIT_BAR = 1; // treat > 1 bar across the cell as one-sided overpressure
const P_MAX = 21; // for pipe colouring

type Task = 'in' | 'out' | 'zero' | 'free';

const TASKS: Record<Task, { label: string; steps: Step[]; start: 'isolated' | 'service'; goal: string }> = {
  in: { label: 'Put in service', steps: PUT_IN_SERVICE, start: 'isolated', goal: 'Bring the isolated, vented transmitter into service without damaging it or releasing process.' },
  out: { label: 'Take out', steps: TAKE_OUT_OF_SERVICE, start: 'service', goal: 'Isolate and depressurise the transmitter so it can be removed safely.' },
  zero: { label: 'Zero check', steps: ZERO_CHECK, start: 'service', goal: 'Check the transmitter zero at full static pressure, without venting.' },
  free: { label: 'Free play', steps: [], start: 'service', goal: 'Open and close any valve and watch what happens.' },
};

const ZERO_P: ManifoldPressures = { cellHi: 0, cellLo: 0, mid: 0 };

/** Pressures of a transmitter that was put in service properly. */
const SERVICE_P: ManifoldPressures = (() => {
  let v = { ...ISOLATED_VENTED };
  let p = ZERO_P;
  for (const s of PUT_IN_SERVICE) {
    v = { ...v, [s.valve]: s.open };
    p = solveManifold(v, PROCESS, p, DP_LIMIT_BAR).pressures;
  }
  return p;
})();

const VALVE_NAME: Record<Valve, string> = {
  blockHi: 'HI block',
  blockLo: 'LO block',
  eqHi: 'HI equalizer',
  eqLo: 'LO equalizer',
  vent: 'Vent',
};

const HAZARD_TEXT: Record<Hazard, { title: string; body: string }> = {
  'one-sided-overpressure': {
    title: 'One-sided overpressure!',
    body: 'Full static pressure is on one side of the cell and almost nothing on the other. A low-range DP cell can be damaged or left with a permanent zero shift. Equalize first.',
  },
  'venting-process': {
    title: 'Process is escaping through the vent!',
    body: 'The vent is open while a block valve connects it to the process. On a hot, toxic or flammable line this is a serious incident. Close the vent first.',
  },
  'process-bypass': {
    title: 'Process bypassing through the manifold',
    body: 'Both blocks and the equalizers are open, so process flows from HI to LO through the manifold. The transmitter reads ~0 and the manifold can be eroded. Close the equalizers.',
  },
};

/* ------------------------------------------------------------------ */
/* Drawing helpers                                                     */
/* ------------------------------------------------------------------ */

function pipeColor(bar: number): string {
  const t = clamp(bar / P_MAX, 0, 1);
  const lerp = (a: number, b: number) => Math.round(a + (b - a) * t);
  // cloud (#ECECEC) → process blue (#2E86C1)
  return `rgb(${lerp(0xd6, 0x2e)}, ${lerp(0xdb, 0x86)}, ${lerp(0xdf, 0xc1)})`;
}

function Pipe({ d, bar }: { d: string; bar: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={brand.navy} strokeWidth={12} strokeLinejoin="round" strokeLinecap="round" />
      <path d={d} fill="none" stroke={pipeColor(bar)} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" style={{ transition: 'stroke 300ms' }} />
    </>
  );
}

function ValveSymbol({
  x,
  y,
  vertical,
  open,
  label,
  highlight,
  onToggle,
}: {
  x: number;
  y: number;
  vertical?: boolean;
  open: boolean;
  label: string;
  highlight?: boolean;
  onToggle: () => void;
}) {
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onToggle();
    }
  };
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${vertical ? 90 : 0})`}
      role="button"
      tabIndex={0}
      aria-pressed={open}
      aria-label={`${label}: ${open ? 'open' : 'closed'}. Click to ${open ? 'close' : 'open'}.`}
      onClick={onToggle}
      onKeyDown={onKey}
      className="cursor-pointer outline-none [&:focus-visible>circle]:stroke-live"
    >
      <circle r={22} fill="transparent" stroke={highlight ? brand.warn : 'transparent'} strokeWidth={2.5} strokeDasharray="4 3" />
      <polygon points="-14,-10 0,0 -14,10" fill={open ? brand.white : brand.navy} stroke={brand.navy} strokeWidth={2} />
      <polygon points="14,-10 0,0 14,10" fill={open ? brand.white : brand.navy} stroke={brand.navy} strokeWidth={2} />
      {/* handwheel stem */}
      <line x1={0} y1={0} x2={0} y2={vertical ? 0 : -16} stroke={brand.navy} strokeWidth={2} />
      {!vertical && <line x1={-7} x2={7} y1={-16} y2={-16} stroke={brand.navy} strokeWidth={3} strokeLinecap="round" />}
    </g>
  );
}

/* ------------------------------------------------------------------ */

export default function ManifoldLab() {
  const [task, setTask] = useState<Task>('in');
  const startState = (t: Task) => (TASKS[t].start === 'isolated' ? { v: ISOLATED_VENTED, p: ZERO_P } : { v: IN_SERVICE, p: SERVICE_P });
  const [valves, setValves] = useState<ValveState>(ISOLATED_VENTED);
  const [pressures, setPressures] = useState<ManifoldPressures>(ZERO_P);
  const [done, setDone] = useState(0); // steps completed in order
  const [mistakes, setMistakes] = useState(0);
  const [hazardsSeen, setHazardsSeen] = useState(0);
  const [lastMsg, setLastMsg] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [lastWrong, setLastWrong] = useState<Valve | null>(null);

  const result = useMemo(() => solveManifold(valves, PROCESS, pressures, DP_LIMIT_BAR), [valves, pressures]);
  const steps = TASKS[task].steps;
  const complete = steps.length > 0 && done >= steps.length;

  const reset = (t: Task = task) => {
    const s = startState(t);
    setTask(t);
    setValves(s.v);
    setPressures(s.p);
    setDone(0);
    setMistakes(0);
    setHazardsSeen(0);
    setLastMsg(null);
    setShowHint(false);
    setLastWrong(null);
  };

  const toggle = (valve: Valve) => {
    const nextValves = { ...valves, [valve]: !valves[valve] };
    const r = solveManifold(nextValves, PROCESS, pressures, DP_LIMIT_BAR);
    setValves(nextValves);
    setPressures(r.pressures);
    setShowHint(false);
    if (r.hazards.length) setHazardsSeen((n) => n + 1);

    if (!steps.length || complete) {
      setLastMsg(null);
      return;
    }
    const expected = steps[done];
    if (lastWrong === valve) {
      // Clicking the same valve again just undoes the wrong step.
      setLastWrong(null);
      setLastMsg('Undone. Now try the correct next step.');
      return;
    }
    if (expected.valve === valve && expected.open === nextValves[valve]) {
      setDone(done + 1);
      setLastMsg(expected.why);
      setLastWrong(null);
    } else {
      setLastWrong(valve);
      setMistakes((m) => m + 1);
      setLastMsg(`That was not the recommended next step (${VALVE_NAME[valve]} ${nextValves[valve] ? 'opened' : 'closed'}). You can undo it by clicking the valve again.`);
    }
  };

  const dpMbar = result.dp * 1000;
  const ma = clamp(pvToMa(dpMbar, DP_RANGE_MBAR), 3.8, 20.5);
  const p = result.pressures;
  const hazard = result.hazards[0];

  return (
    <LabFrame number="2.2" title="The 5-valve manifold" badge="FT-301 · 0–250 mbar · 20 bar static">
      <div className="border-b border-cloud px-5 pt-4 pb-3">
        <Segmented
          label="Task"
          value={task}
          onChange={(t) => reset(t)}
          options={(Object.keys(TASKS) as Task[]).map((t) => ({ value: t, label: TASKS[t].label }))}
        />
        <p className="mt-2 text-sm text-navy-soft">{TASKS[task].goal}</p>
      </div>

      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
          <svg viewBox="0 0 640 330" className="w-full" role="group" aria-label="5-valve manifold. Valves are buttons.">
            {/* manifold body */}
            <rect x={110} y={40} width={330} height={260} rx={14} fill={brand.cloud} stroke={brand.mist} />
            <text x={275} y={32} textAnchor="middle" fontSize={11} letterSpacing={2} fill={brand.steel}>5-VALVE MANIFOLD</text>

            {/* process lines */}
            <Pipe d="M20 80 H128" bar={PROCESS.hiBar} />
            <Pipe d="M20 260 H128" bar={PROCESS.loBar} />
            <text x={20} y={64} fontSize={11.5} fontWeight={600} fill={brand.navy}>HI process</text>
            <text x={20} y={110} fontSize={11} fill={brand.steel} fontFamily="IBM Plex Mono, monospace">{PROCESS.hiBar.toFixed(2)} bar</text>
            <text x={20} y={244} fontSize={11.5} fontWeight={600} fill={brand.navy}>LO process</text>
            <text x={20} y={290} fontSize={11} fill={brand.steel} fontFamily="IBM Plex Mono, monospace">{PROCESS.loBar.toFixed(2)} bar</text>

            {/* HI chamber */}
            <Pipe d="M172 80 H430 V140 H468" bar={p.cellHi} />
            <Pipe d="M290 80 V98" bar={p.cellHi} />
            {/* LO chamber */}
            <Pipe d="M172 260 H430 V200 H468" bar={p.cellLo} />
            <Pipe d="M290 260 V237" bar={p.cellLo} />
            {/* middle chamber */}
            <Pipe d="M290 142 V193" bar={p.mid} />
            <Pipe d="M242 170 H290" bar={p.mid} />
            {/* vent outlet */}
            <Pipe d="M150 170 H198" bar={valves.vent ? p.mid * 0.4 : 0} />
            <text x={140} y={174} textAnchor="end" fontSize={11} fill={brand.steel}>to vent</text>
            {valves.vent && hazard === 'venting-process' && (
              <g>
                {[0, 1, 2].map((i) => (
                  <circle key={i} cx={128 - i * 10} cy={170 + (i % 2 ? -6 : 6)} r={4 - i} fill={brand.fault} opacity={0.7}>
                    <animate attributeName="cx" values={`${150 - i * 10};${100 - i * 10}`} dur="0.8s" repeatCount="indefinite" />
                  </circle>
                ))}
              </g>
            )}

            {/* valves */}
            <ValveSymbol x={150} y={80} open={valves.blockHi} label="HI block valve" highlight={showHint && steps[done]?.valve === 'blockHi'} onToggle={() => toggle('blockHi')} />
            <ValveSymbol x={150} y={260} open={valves.blockLo} label="LO block valve" highlight={showHint && steps[done]?.valve === 'blockLo'} onToggle={() => toggle('blockLo')} />
            <ValveSymbol x={290} y={120} vertical open={valves.eqHi} label="HI equalizer valve" highlight={showHint && steps[done]?.valve === 'eqHi'} onToggle={() => toggle('eqHi')} />
            <ValveSymbol x={290} y={215} vertical open={valves.eqLo} label="LO equalizer valve" highlight={showHint && steps[done]?.valve === 'eqLo'} onToggle={() => toggle('eqLo')} />
            <ValveSymbol x={220} y={170} open={valves.vent} label="Vent valve" highlight={showHint && steps[done]?.valve === 'vent'} onToggle={() => toggle('vent')} />

            {/* valve labels */}
            <text x={150} y={112} textAnchor="middle" fontSize={10.5} fill={brand.navySoft}>HI block</text>
            <text x={150} y={292} textAnchor="middle" fontSize={10.5} fill={brand.navySoft}>LO block</text>
            <text x={308} y={124} fontSize={10.5} fill={brand.navySoft}>HI equalizer</text>
            <text x={308} y={219} fontSize={10.5} fill={brand.navySoft}>LO equalizer</text>
            <text x={220} y={150} textAnchor="middle" fontSize={10.5} fill={brand.navySoft}>Vent</text>

            {/* chamber pressures */}
            <text x={372} y={72} textAnchor="middle" fontSize={11} fill={brand.navy} fontFamily="IBM Plex Mono, monospace">{p.cellHi.toFixed(2)}</text>
            <text x={372} y={282} textAnchor="middle" fontSize={11} fill={brand.navy} fontFamily="IBM Plex Mono, monospace">{p.cellLo.toFixed(2)}</text>
            <text x={262} y={190} textAnchor="middle" fontSize={10} fill={brand.steel} fontFamily="IBM Plex Mono, monospace">{p.mid.toFixed(2)}</text>

            {/* DP transmitter */}
            <g>
              <rect x={468} y={112} width={26} height={116} rx={4} fill={brand.mist} stroke={brand.navy} strokeWidth={2} />
              <text x={481} y={145} textAnchor="middle" fontSize={11} fontWeight={700} fill={brand.navy}>H</text>
              <text x={481} y={205} textAnchor="middle" fontSize={11} fontWeight={700} fill={brand.navy}>L</text>
              <rect x={494} y={120} width={110} height={100} rx={12} fill={hazard === 'one-sided-overpressure' ? brand.fault : brand.navySoft} style={{ transition: 'fill 200ms' }} />
              <rect x={504} y={132} width={90} height={44} rx={4} fill="#D5F5E3" />
              <text x={549} y={152} textAnchor="middle" fontSize={14} fontFamily="IBM Plex Mono, monospace" fill={brand.navy}>
                {dpMbar.toFixed(0)}
              </text>
              <text x={549} y={168} textAnchor="middle" fontSize={9.5} fill={brand.navySoft}>mbar DP</text>
              <text x={549} y={198} textAnchor="middle" fontSize={11} fontWeight={600} fill={brand.white}>FT-301</text>
              <text x={549} y={212} textAnchor="middle" fontSize={10} fill={brand.mist} fontFamily="IBM Plex Mono, monospace">{ma.toFixed(2)} mA</text>
            </g>
          </svg>
          <p className="px-2 pb-1 text-xs text-steel">
            Click a valve to open or close it. <span className="font-semibold text-navy">Filled = closed</span>, outline = open. Darker
            blue pipe = higher pressure.
          </p>
        </div>

        {/* Procedure panel */}
        <div className="flex flex-col gap-3 p-5">
          {steps.length > 0 ? (
            <>
              <LabLabel>
                Procedure · {Math.min(done, steps.length)}/{steps.length} steps
              </LabLabel>
              <ol className="space-y-2">
                {steps.map((s, i) => {
                  const state = i < done ? 'done' : i === done ? 'next' : 'todo';
                  return (
                    <li key={i} className={`flex gap-2 text-sm ${state === 'todo' ? 'text-mist' : 'text-navy'}`}>
                      <span
                        className={[
                          'mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full text-[11px] font-semibold',
                          state === 'done' ? 'bg-ok text-white' : state === 'next' ? 'bg-navy text-white' : 'bg-cloud text-steel',
                        ].join(' ')}
                      >
                        {state === 'done' ? '✓' : i + 1}
                      </span>
                      <span>
                        {state === 'done' ? `${s.open ? 'Open' : 'Close'} ${VALVE_NAME[s.valve]}` : state === 'next' ? 'Next step: which valve?' : '…'}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <div className="mt-2 flex flex-wrap gap-2">
                <LabButton variant="secondary" onClick={() => setShowHint(true)} disabled={complete}>
                  Hint
                </LabButton>
                <LabButton variant="secondary" onClick={() => reset()}>
                  Restart task
                </LabButton>
              </div>
              {showHint && !complete && (
                <p className="text-sm text-navy-soft">
                  <b>
                    {steps[done].open ? 'Open' : 'Close'} the {VALVE_NAME[steps[done].valve]}
                  </b>{' '}
                  (highlighted on the drawing).
                </p>
              )}
            </>
          ) : (
            <>
              <LabLabel>Free play</LabLabel>
              <p className="text-sm text-navy-soft">No checklist. Try to cause each hazard on purpose, then work out how to recover.</p>
              <LabButton variant="secondary" onClick={() => reset()}>
                Reset to in service
              </LabButton>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="HI chamber" value={p.cellHi.toFixed(2)} unit="bar" />
        <Readout label="LO chamber" value={p.cellLo.toFixed(2)} unit="bar" />
        <Readout label="DP measured" value={dpMbar.toFixed(0)} unit="mbar" tone={hazard ? 'fault' : 'live'} big />
        <Readout label="Mistakes / hazards" value={`${mistakes} / ${hazardsSeen}`} tone={mistakes + hazardsSeen ? 'warn' : 'ok'} />
      </div>

      <div className="flex flex-col gap-3 px-5 pb-5">
        {result.hazards.map((h) => (
          <Insight key={h} tone="fault" title={HAZARD_TEXT[h].title}>
            {HAZARD_TEXT[h].body}
          </Insight>
        ))}
        {complete ? (
          <Insight tone={mistakes + hazardsSeen === 0 ? 'ok' : 'warn'} title={mistakes + hazardsSeen === 0 ? 'Task complete, perfect sequence ✓' : 'Task complete'}>
            {mistakes + hazardsSeen === 0
              ? 'No wrong steps and no hazards. That is exactly how it should be done in the field.'
              : `Finished with ${mistakes} out-of-order step(s) and ${hazardsSeen} hazard(s). Restart the task and try for a clean run.`}
            {lastMsg && <span className="mt-1 block">{lastMsg}</span>}
          </Insight>
        ) : (
          lastMsg && !result.hazards.length && (
            <Insight
              tone={lastMsg.startsWith('That was not') ? 'warn' : 'live'}
              title={lastMsg.startsWith('That was not') ? 'Not quite' : lastMsg.startsWith('Undone') ? 'Undone' : 'Correct ✓'}
            >
              {lastMsg}
            </Insight>
          )
        )}
      </div>
    </LabFrame>
  );
}

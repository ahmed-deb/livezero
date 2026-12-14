import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { Insight, LabButton, LabFrame, LabLabel } from './LabFrame';

type Action = 'ato' | 'atc'; // air-to-open (fail close) / air-to-close (fail open)

const SERVICES = [
  { name: 'Fuel gas to a furnace burner', safe: 'close', why: 'On failure, stop the fuel: no uncontrolled firing.' },
  { name: 'Cooling water to an exothermic reactor', safe: 'open', why: 'On failure, keep cooling: a runaway reaction is the big hazard.' },
  { name: 'Compressor anti-surge (recycle) valve', safe: 'open', why: 'On failure, open the recycle to protect the compressor from surge.' },
  { name: 'Feed to a tank that could overflow', safe: 'close', why: 'On failure, stop filling.' },
  { name: 'Steam to a heat exchanger', safe: 'close', why: 'On failure, stop heating to avoid overheating the product.' },
] as const;

export default function ActuatorLab() {
  const [action, setAction] = useState<Action>('ato');
  const [out, setOut] = useState(60);
  const [airFail, setAirFail] = useState(false);
  const [sigFail, setSigFail] = useState(false);
  const [qi, setQi] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);

  const ma = sigFail ? 0 : 4 + 0.16 * out;
  const sigPct = sigFail ? 0 : out;
  // The positioner is configured so that controller output = valve opening.
  // Air-to-open: more air → more open. Air-to-close: more air → more closed.
  // A loop-powered positioner that loses its 4–20 mA signal has no power, so it vents the actuator too.
  const failed = airFail || sigFail;
  const airBar = failed ? 0 : action === 'ato' ? 0.2 + 0.008 * sigPct : 0.2 + 0.008 * (100 - sigPct);
  const opening = failed ? (action === 'ato' ? 0 : 100) : sigPct;
  const stemY = 120 - opening * 0.4;
  const q = SERVICES[qi % SERVICES.length];

  return (
    <LabFrame number="6.4" title="Actuators, positioners and fail-safe action" badge="4–20 mA → positioner → air → spring & diaphragm">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
          <svg viewBox="0 0 560 260" className="w-full" role="img" aria-label={`Control valve ${opening.toFixed(0)} percent open`}>
            {/* actuator */}
            <path d="M190 30 Q280 0 370 30 L370 60 L190 60 Z" fill={brand.mist} stroke={brand.navy} strokeWidth={2} />
            <line x1={190} x2={370} y1={45} y2={45} stroke={brand.navy} strokeWidth={2} strokeDasharray={action === 'ato' ? '0' : '0'} />
            <text x={280} y={24} textAnchor="middle" fontSize={10.5} fill={brand.navySoft}>
              {action === 'ato' ? 'air below diaphragm, spring pushes down' : 'air above diaphragm, spring pushes up'}
            </text>
            <path d={`M262 62 ${Array.from({ length: 6 }, (_, i) => `L${i % 2 ? 262 : 298} ${66 + i * 6}`).join(' ')}`} fill="none" stroke={brand.navySoft} strokeWidth={2} />
            {/* stem */}
            <rect x={276} y={stemY - 50} width={8} height={90} fill={brand.navy} style={{ transition: 'y 300ms' }} />
            {/* body */}
            <path d="M120 150 H230 Q280 110 330 150 H440 V210 H330 Q280 250 230 210 H120 Z" fill={brand.white} stroke={brand.navy} strokeWidth={3} />
            <rect x={262} y={stemY + 38} width={36} height={14} rx={4} fill={brand.navySoft} style={{ transition: 'y 300ms' }} />
            <rect x={250} y={178} width={60} height={6} fill={brand.steel} />
            {/* flow arrow */}
            <text x={130} y={140} fontSize={10.5} fill={brand.steel}>flow →</text>
            {/* positioner */}
            <rect x={390} y={40} width={90} height={50} rx={8} fill={brand.navySoft} />
            <text x={435} y={60} textAnchor="middle" fontSize={10.5} fill={brand.white}>positioner</text>
            <text x={435} y={78} textAnchor="middle" fontSize={10.5} fill={brand.live} fontFamily="IBM Plex Mono, monospace">
              {airBar.toFixed(2)} bar
            </text>
            <line x1={480} x2={540} y1={65} y2={65} stroke={brand.navy} strokeDasharray="6 4" />
            <text x={545} y={60} fontSize={10.5} fill={brand.navySoft} textAnchor="end">
              {ma.toFixed(1)} mA
            </text>
            <line x1={390} x2={372} y1={70} y2={action === 'ato' ? 55 : 35} stroke={brand.navy} strokeWidth={2} />
            <text x={280} y={248} textAnchor="middle" fontSize={13} fontWeight={600} fill={brand.navy} fontFamily="IBM Plex Mono, monospace">
              {opening.toFixed(0)} % open
            </text>
          </svg>
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Segmented label="Actuator action" value={action} onChange={setAction} columns={1} options={[{ value: 'ato', label: 'Air-to-open (fail closed, FC)' }, { value: 'atc', label: 'Air-to-close (fail open, FO)' }]} />
          <Slider label="Controller output" value={out} min={0} max={100} step={1} decimals={0} unit="%" onChange={setOut} />
          <div className="flex flex-wrap gap-2">
            <LabButton variant={airFail ? 'primary' : 'secondary'} onClick={() => setAirFail((v) => !v)}>
              {airFail ? 'Restore air' : 'Fail instrument air'}
            </LabButton>
            <LabButton variant={sigFail ? 'primary' : 'secondary'} onClick={() => setSigFail((v) => !v)}>
              {sigFail ? 'Restore signal' : 'Cut 4–20 mA'}
            </LabButton>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Signal" value={ma.toFixed(1)} unit="mA" />
        <Readout label="Air to actuator" value={airBar.toFixed(2)} unit="bar" />
        <Readout label="Valve opening" value={opening.toFixed(0)} unit="%" tone="live" big />
        <Readout label="Fail position" value={action === 'ato' ? 'Closed' : 'Open'} mono={false} />
      </div>
      <div className="flex flex-col gap-4 px-5 pb-5">
        {airFail || sigFail ? (
          <Insight tone="warn" title={`Failure: the spring drives the valve ${action === 'ato' ? 'CLOSED' : 'OPEN'}`}>
            With no air (or a positioner with no signal venting its output), the spring wins. The fail position is chosen when the valve is
            specified, and must be the <b>safe</b> position for the process.
          </Insight>
        ) : null}
        <div className="rounded-xl bg-cloud p-4">
          <LabLabel>Which fail action?</LabLabel>
          <p className="font-medium text-navy">{q.name}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(['close', 'open'] as const).map((opt) => (
              <LabButton key={opt} variant="secondary" onClick={() => setAnswer(opt)} disabled={answer !== null}>
                Fail {opt === 'close' ? 'closed (FC)' : 'open (FO)'}
              </LabButton>
            ))}
            {answer && (
              <LabButton
                onClick={() => {
                  setQi((i) => i + 1);
                  setAnswer(null);
                }}
              >
                Next →
              </LabButton>
            )}
          </div>
          {answer && (
            <p className={`mt-2 text-sm ${answer === q.safe ? 'text-ok' : 'text-fault'}`}>
              <b>{answer === q.safe ? 'Correct.' : `No: fail ${q.safe}.`}</b> {q.why}
            </p>
          )}
        </div>
      </div>
    </LabFrame>
  );
}

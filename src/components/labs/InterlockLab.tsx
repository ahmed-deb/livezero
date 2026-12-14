import { useEffect, useRef, useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Readout } from '@/components/ui/Readout';
import { Tank } from '@/components/instruments/Tank';
import { TrendChart } from '@/components/charts/TrendChart';
import { Insight, LabButton, LabFrame, LabLabel } from './LabFrame';

const LSHH = 90; // % trip: close inlet XV-101
const LSLL = 10; // % trip: stop pump P-101
const TANK_M3 = 20;

interface Plant {
  level: number; // %
  xvOpen: boolean;
  pumpRunning: boolean;
  hhLatched: boolean;
  llLatched: boolean;
}

function Gate({ x, y, label, active }: { x: number; y: number; label: string; active: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={56} height={34} rx={6} fill={active ? brand.fault : brand.white} stroke={brand.navy} strokeWidth={1.5} />
      <text x={x + 28} y={y + 21} textAnchor="middle" fontSize={11} fontWeight={600} fill={active ? brand.white : brand.navy}>
        {label}
      </text>
    </g>
  );
}

export default function InterlockLab() {
  const [inflow, setInflow] = useState(40); // m³/h
  const [outflow] = useState(30); // m³/h, pump
  const [operatorXv, setOperatorXv] = useState(true);
  const [operatorPump, setOperatorPump] = useState(true);
  const [bypassHH, setBypassHH] = useState(false);
  const [plant, setPlant] = useState<Plant>({ level: 60, xvOpen: true, pumpRunning: true, hhLatched: false, llLatched: false });
  const [trend, setTrend] = useState<number[]>([]);
  const [overflowed, setOverflowed] = useState(false);
  const ref = useRef({ inflow, outflow, operatorXv, operatorPump, bypassHH });
  ref.current = { inflow, outflow, operatorXv, operatorPump, bypassHH };

  useEffect(() => {
    const dt = 0.1;
    const speed = 30; // simulated seconds per real second
    const id = window.setInterval(() => {
      setPlant((p) => {
        const c = ref.current;
        const hhTrip = p.level >= LSHH && !c.bypassHH;
        const llTrip = p.level <= LSLL;
        const hhLatched = p.hhLatched || hhTrip;
        const llLatched = p.llLatched || llTrip;
        const xvOpen = c.operatorXv && !hhLatched;
        const pumpRunning = c.operatorPump && !llLatched;
        const dV = ((xvOpen ? c.inflow : 0) - (pumpRunning ? c.outflow : 0)) * (dt * speed) / 3600; // m³
        const level = Math.min(100, Math.max(0, p.level + (dV / TANK_M3) * 100));
        return { level, xvOpen, pumpRunning, hhLatched, llLatched };
      });
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  const levelRef = useRef(plant.level);
  levelRef.current = plant.level;
  useEffect(() => {
    const id = window.setInterval(() => setTrend((t) => [...t.slice(-149), levelRef.current]), 200);
    return () => window.clearInterval(id);
  }, []);

  const reset = () =>
    setPlant((p) => ({
      ...p,
      hhLatched: p.level >= LSHH && !bypassHH ? true : false,
      llLatched: p.level <= LSLL ? true : false,
    }));

  useEffect(() => {
    if (plant.level >= 100) setOverflowed(true);
  }, [plant.level]);

  const hhNow = plant.level >= LSHH;
  const llNow = plant.level <= LSLL;

  return (
    <LabFrame number="1.3" title="Interlocks: trip, latch and reset" badge="LSHH-101 closes XV-101 · LSLL-101 stops P-101">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
          <svg viewBox="0 0 640 300" className="w-full" role="img" aria-label="Tank with inlet valve, outlet pump, level switches and interlock logic">
            {/* inlet */}
            <line x1={20} x2={140} y1={50} y2={50} stroke={brand.navy} strokeWidth={6} />
            <line x1={140} x2={140} y1={50} y2={70} stroke={brand.navy} strokeWidth={6} />
            <g transform="translate(80 50)">
              <polygon points="-14,-10 0,0 -14,10" fill={plant.xvOpen ? brand.white : brand.navy} stroke={brand.navy} strokeWidth={2} />
              <polygon points="14,-10 0,0 14,10" fill={plant.xvOpen ? brand.white : brand.navy} stroke={brand.navy} strokeWidth={2} />
              <rect x={-9} y={-30} width={18} height={14} fill={brand.mist} stroke={brand.navy} />
              <text x={0} y={-36} textAnchor="middle" fontSize={11} fontWeight={600} fill={brand.navy}>XV-101</text>
              <text x={0} y={26} textAnchor="middle" fontSize={10} fill={plant.xvOpen ? brand.ok : brand.fault}>
                {plant.xvOpen ? 'OPEN' : 'CLOSED'}
              </text>
            </g>
            <Tank x={100} y={70} width={120} height={190} fill={plant.level / 100} tag="" marks={[{ at: LSHH / 100, label: 'HH' }, { at: LSLL / 100, label: 'LL' }]} />
            {/* switches */}
            <g>
              <circle cx={250} cy={70 + 190 * (1 - LSHH / 100)} r={15} fill={hhNow ? brand.fault : brand.white} stroke={brand.navy} strokeWidth={1.5} />
              <text x={250} y={74 + 190 * (1 - LSHH / 100)} textAnchor="middle" fontSize={8} fontWeight={700} fill={hhNow ? brand.white : brand.navy}>LSHH</text>
              <line x1={220} x2={235} y1={70 + 190 * (1 - LSHH / 100)} y2={70 + 190 * (1 - LSHH / 100)} stroke={brand.navy} strokeWidth={1.5} />
              <circle cx={250} cy={70 + 190 * (1 - LSLL / 100)} r={15} fill={llNow ? brand.fault : brand.white} stroke={brand.navy} strokeWidth={1.5} />
              <text x={250} y={74 + 190 * (1 - LSLL / 100)} textAnchor="middle" fontSize={8} fontWeight={700} fill={llNow ? brand.white : brand.navy}>LSLL</text>
              <line x1={220} x2={235} y1={70 + 190 * (1 - LSLL / 100)} y2={70 + 190 * (1 - LSLL / 100)} stroke={brand.navy} strokeWidth={1.5} />
            </g>
            {/* outlet + pump */}
            <line x1={160} x2={160} y1={260} y2={282} stroke={brand.navy} strokeWidth={6} />
            <line x1={160} x2={300} y1={282} y2={282} stroke={brand.navy} strokeWidth={6} />
            <g transform="translate(240 282)">
              <circle r={16} fill={plant.pumpRunning ? brand.ok : brand.mist} stroke={brand.navy} strokeWidth={2} />
              <polygon points="-6,-8 10,0 -6,8" fill={brand.white} />
              <text x={0} y={-22} textAnchor="middle" fontSize={11} fontWeight={600} fill={brand.navy}>P-101</text>
            </g>
            <text x={160} y={170} textAnchor="middle" fontSize={22} fontWeight={600} fill={brand.navy} fontFamily="IBM Plex Mono, monospace">
              {plant.level.toFixed(0)}%
            </text>
            {overflowed && (
              <text x={160} y={64} textAnchor="middle" fontSize={12} fontWeight={700} fill={brand.fault}>
                OVERFLOW!
              </text>
            )}

            {/* logic */}
            <text x={470} y={26} textAnchor="middle" fontSize={11} letterSpacing={2} fill={brand.steel}>INTERLOCK LOGIC</text>
            <line x1={330} x2={330} y1={36} y2={286} stroke={brand.mist} strokeDasharray="4 4" />
            {/* HH path */}
            <text x={350} y={68} fontSize={11} fill={brand.navy}>LSHH</text>
            <Gate x={390} y={50} label={bypassHH ? 'BYPASS' : 'AND'} active={hhNow && !bypassHH} />
            <Gate x={470} y={50} label="LATCH" active={plant.hhLatched} />
            <text x={545} y={62} fontSize={10.5} fill={brand.navy}>close</text>
            <text x={545} y={76} fontSize={10.5} fontWeight={600} fill={brand.navy}>XV-101</text>
            <line x1={378} x2={390} y1={67} y2={67} stroke={brand.navy} />
            <line x1={446} x2={470} y1={67} y2={67} stroke={brand.navy} />
            <line x1={526} x2={540} y1={67} y2={67} stroke={brand.navy} />
            {/* LL path */}
            <text x={350} y={168} fontSize={11} fill={brand.navy}>LSLL</text>
            <Gate x={470} y={150} label="LATCH" active={plant.llLatched} />
            <line x1={378} x2={470} y1={167} y2={167} stroke={brand.navy} />
            <line x1={526} x2={540} y1={167} y2={167} stroke={brand.navy} />
            <text x={545} y={162} fontSize={10.5} fill={brand.navy}>stop</text>
            <text x={545} y={176} fontSize={10.5} fontWeight={600} fill={brand.navy}>P-101</text>
            <text x={350} y={240} fontSize={10.5} fill={brand.steel}>Trip → latched. Reset only works</text>
            <text x={350} y={256} fontSize={10.5} fill={brand.steel}>when the trip condition has cleared.</text>
          </svg>
        </div>

        <div className="flex flex-col gap-4 p-5">
          <Slider label="Feed flow into tank" value={inflow} min={0} max={80} step={1} decimals={0} unit="m³/h" onChange={setInflow} hint={`Pump takes out ${outflow} m³/h`} />
          <div>
            <LabLabel>Operator commands</LabLabel>
            <div className="flex flex-wrap gap-2">
              <LabButton variant={operatorXv ? 'primary' : 'secondary'} onClick={() => setOperatorXv((v) => !v)}>
                XV-101: {operatorXv ? 'OPEN cmd' : 'CLOSE cmd'}
              </LabButton>
              <LabButton variant={operatorPump ? 'primary' : 'secondary'} onClick={() => setOperatorPump((v) => !v)}>
                P-101: {operatorPump ? 'START cmd' : 'STOP cmd'}
              </LabButton>
            </div>
          </div>
          <div>
            <LabLabel>Interlocks</LabLabel>
            <div className="flex flex-wrap gap-2">
              <LabButton onClick={reset} disabled={!plant.hhLatched && !plant.llLatched}>
                Reset trips
              </LabButton>
              <LabButton variant="secondary" onClick={() => setBypassHH((b) => !b)}>
                {bypassHH ? 'Remove HH bypass' : 'Bypass LSHH'}
              </LabButton>
            </div>
          </div>
          <LabButton
            variant="secondary"
            onClick={() => {
              setPlant({ level: 60, xvOpen: true, pumpRunning: true, hhLatched: false, llLatched: false });
              setOverflowed(false);
              setBypassHH(false);
              setOperatorPump(true);
              setOperatorXv(true);
            }}
          >
            Restart simulation
          </LabButton>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Tank level" value={plant.level.toFixed(1)} unit="%" tone="live" big />
        <Readout label="XV-101" value={plant.xvOpen ? 'Open' : 'Closed'} mono={false} tone={plant.xvOpen ? 'ok' : 'fault'} />
        <Readout label="P-101" value={plant.pumpRunning ? 'Running' : 'Stopped'} mono={false} tone={plant.pumpRunning ? 'ok' : 'fault'} />
        <Readout label="Trips latched" value={[plant.hhLatched && 'HH', plant.llLatched && 'LL'].filter(Boolean).join(' + ') || 'none'} mono={false} tone={plant.hhLatched || plant.llLatched ? 'warn' : 'neutral'} />
      </div>
      <div className="px-5">
        <TrendChart samples={trend} capacity={150} min={0} max={100} gridLines={[LSLL, 50, LSHH]} unit="%" windowLabel="level, last ~30 s" height={110} />
      </div>
      <div className="px-5 py-4">
        {bypassHH ? (
          <Insight tone="fault" title="Protection bypassed">
            With LSHH bypassed, nothing stops an overflow except the operator. Real plants allow bypasses only with a permit, a time limit and
            extra supervision. Watch the level now.
          </Insight>
        ) : plant.hhLatched ? (
          <Insight tone="warn" title="High-high trip: XV-101 forced closed">
            The trip is <b>latched</b>: even if the level falls below 90 %, the valve stays closed until someone presses Reset. The operator's
            open command is ignored, because the interlock has priority.
          </Insight>
        ) : plant.llLatched ? (
          <Insight tone="warn" title="Low-low trip: P-101 stopped">
            This protects the pump from running dry. Raise the level above 10 %, then Reset.
          </Insight>
        ) : (
          <Insight tone="live" title="Make it trip">
            Increase the feed flow to fill the tank. Then try to reset while the level is still above 90 %, and try the bypass.
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

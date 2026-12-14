import { useMemo, useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { LinePlot } from '@/components/charts/LinePlot';
import { Insight, LabFrame, LabLabel } from './LabFrame';
import { damperAttenuation, simulateSwitch } from '@/engine/pressure/switch';

const FREQ = 2; // Hz, e.g. a reciprocating pump
const SECONDS = 6;
const DAMPERS = { none: 0, snubber: 0.25, damper: 1.5 } as const;
type Damper = keyof typeof DAMPERS;

export default function SwitchLab() {
  const [mean, setMean] = useState(9.4);
  const [amp, setAmp] = useState(1.2);
  const [setpoint, setSetpoint] = useState(10);
  const [deadband, setDeadband] = useState(0.3);
  const [damper, setDamper] = useState<Damper>('none');
  const tau = DAMPERS[damper];

  const sim = useMemo(
    () => simulateSwitch({ mean, amplitude: amp, freqHz: FREQ, tau, cfg: { setpoint, deadband, action: 'high' }, seconds: SECONDS, dt: 0.01 }),
    [mean, amp, tau, setpoint, deadband],
  );

  // shade periods where the switch is tripped
  const bands: { from: number; to: number; color: string; opacity: number }[] = [];
  let start: number | null = null;
  for (const [t, s] of sim.state) {
    if (s && start === null) start = t;
    if (!s && start !== null) {
      bands.push({ from: start, to: t, color: brand.warn, opacity: 0.18 });
      start = null;
    }
  }
  if (start !== null) bands.push({ from: start, to: SECONDS, color: brand.warn, opacity: 0.18 });

  const tripsPerHour = (sim.trips / SECONDS) * 3600;
  const reach = damperAttenuation(FREQ, tau) * amp;

  return (
    <LabFrame number="2.4" title="Pressure switch, deadband and pulsation damping" badge="PSH-120 · reciprocating pump discharge">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-4 lg:border-r lg:border-b-0">
          <LabLabel>Pressure at the switch (last {SECONDS} s) · orange = switch tripped</LabLabel>
          <LinePlot
            ariaLabel="Raw and damped pressure with switch setpoint"
            x={{ min: 0, max: SECONDS, label: 'time (s)', ticks: [0, 1, 2, 3, 4, 5, 6] }}
            y={{ min: mean - 2.2, max: mean + 2.2, label: 'bar' }}
            series={[
              { points: sim.raw, color: brand.mist, width: 1.5, label: 'Process (pulsating)' },
              { points: sim.damped, color: brand.navy, width: 2.5, label: 'At the switch element' },
            ]}
            vBands={bands}
            hLines={[
              { y: setpoint, color: brand.fault, label: `trip ${setpoint.toFixed(1)}` },
              { y: setpoint - deadband, color: brand.ok, label: `reset ${(setpoint - deadband).toFixed(1)}` },
            ]}
            legend
            height={280}
          />
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Slider label="Average pressure" value={mean} min={7} max={11} step={0.05} unit="bar" onChange={setMean} />
          <Slider label="Pulsation amplitude" value={amp} min={0} max={2} step={0.05} unit="± bar" onChange={setAmp} />
          <Segmented
            label="Pulsation protection"
            value={damper}
            onChange={setDamper}
            options={[
              { value: 'none', label: 'None' },
              { value: 'snubber', label: 'Snubber' },
              { value: 'damper', label: 'Damper' },
            ]}
          />
          <Slider label="Trip setpoint (rising)" value={setpoint} min={8} max={12} step={0.1} decimals={1} unit="bar" onChange={setSetpoint} />
          <Slider label="Deadband" value={deadband} min={0.05} max={2} step={0.05} unit="bar" onChange={setDeadband} hint="Switch resets at setpoint − deadband" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Trips in 6 s" value={String(sim.trips)} tone={sim.trips > 1 ? 'fault' : sim.trips === 1 ? 'warn' : 'ok'} big />
        <Readout label="≈ Trips per hour" value={tripsPerHour.toFixed(0)} />
        <Readout label="Swing at element" value={`±${reach.toFixed(2)}`} unit="bar" />
        <Readout label="Damping time constant" value={tau.toFixed(2)} unit="s" />
      </div>
      <div className="px-5 pb-5">
        {sim.trips > 1 ? (
          <Insight tone="fault" title="The switch is chattering">
            Each pulsation peak crosses the setpoint and each trough crosses the reset point, so the contacts open and close {sim.trips} times
            in {SECONDS} s. That is about {tripsPerHour.toFixed(0)} operations per hour: contact wear, nuisance alarms and possibly a pump
            starting and stopping. Add a damper, or widen the deadband.
          </Insight>
        ) : sim.trips === 1 ? (
          <Insight tone="warn" title="One clean trip">
            The switch tripped once and stayed tripped. That's the behaviour you want when the pressure really is high.
          </Insight>
        ) : (
          <Insight tone="ok" title="Stable: no trips">
            The pressure at the switch stays below the setpoint. Try raising the average pressure to just under the setpoint, with
            no damping, and watch what happens.
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { LinePlot, sample } from '@/components/charts/LinePlot';
import { Insight, LabFrame, LabLabel } from './LabFrame';
import { loopCableOhms, maxCableLength } from '@/engine/signals/cable';

const DESIGN_MA = 22; // transmitters can drive up to ~22 mA (NE 43 fail-high + margin)

export default function LoopBudgetLab() {
  const [supply, setSupply] = useState(24);
  const [load, setLoad] = useState('250');
  const [barrier, setBarrier] = useState<'none' | 'isolator' | 'zener'>('none');
  const [length, setLength] = useState(800);
  const [area, setArea] = useState('1.0');
  const [liftOff, setLiftOff] = useState(10.5);

  const loadOhms = Number(load);
  const barrierOhms = barrier === 'zener' ? 340 : barrier === 'isolator' ? 0 : 0;
  const barrierVolts = barrier === 'isolator' ? 8 : 0; // isolator field supply drop (typ. ~16 V available from 24 V)
  const cableOhms = loopCableOhms(length, Number(area));
  const totalOhms = loadOhms + barrierOhms + cableOhms;
  const effSupply = supply - barrierVolts;
  const vAt = (ma: number) => effSupply - (ma / 1000) * totalOhms;
  const vTx = vAt(DESIGN_MA);
  const ok = vTx >= liftOff;
  const maxLoad = Math.max(0, (effSupply - liftOff) / (DESIGN_MA / 1000));
  const maxLen = maxCableLength({ supplyVolts: effSupply, loadOhms: loadOhms + barrierOhms, minVolts: liftOff, areaMm2: Number(area) });
  const clipMa = Math.min(DESIGN_MA, Math.max(0, ((effSupply - liftOff) / totalOhms) * 1000));

  return (
    <LabFrame number="0.3" title="Loop power budget: will this loop work?" badge="V_tx = V_supply − I × R_total">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-4 lg:border-r lg:border-b-0">
          <LabLabel>Voltage left at the transmitter terminals vs loop current</LabLabel>
          <LinePlot
            ariaLabel="Transmitter terminal voltage against loop current"
            x={{ min: 0, max: 24, ticks: [0, 4, 8, 12, 16, 20, 24], label: 'Loop current (mA)' }}
            y={{ min: 0, max: 36, ticks: [0, 6, 12, 18, 24, 30, 36], label: 'Volts at transmitter' }}
            series={[{ points: sample(vAt, 0, 24, 2), color: brand.navy }]}
            hBands={[{ from: 0, to: liftOff, color: brand.fault, label: 'Not enough voltage to run' }]}
            vLines={[{ x: 20, label: '20 mA', color: brand.steel }, { x: DESIGN_MA, label: '22', color: brand.warn }]}
            markers={[{ x: DESIGN_MA, y: vTx, color: ok ? brand.ok : brand.fault, label: `${vTx.toFixed(1)} V` }]}
            height={230}
          />
          <LabLabel>Datasheet load diagram: allowed loop resistance vs supply voltage</LabLabel>
          <LinePlot
            ariaLabel="Maximum loop resistance against supply voltage"
            x={{ min: 10, max: 36, ticks: [10, 15, 20, 24, 30, 36], label: 'Supply voltage at transmitter side (V)' }}
            y={{ min: 0, max: 1200, ticks: [0, 250, 500, 750, 1000, 1200], label: 'Ω' }}
            series={[{ points: sample((v) => Math.max(0, ((v - liftOff) / DESIGN_MA) * 1000), 10, 36, 2), color: brand.live }]}
            markers={[{ x: Math.min(Math.max(effSupply, 10), 36), y: totalOhms, color: ok ? brand.ok : brand.fault, label: `${totalOhms.toFixed(0)} Ω` }]}
            height={200}
          />
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Slider label="Power supply" value={supply} min={12} max={30} step={0.5} decimals={1} unit="V DC" onChange={setSupply} />
          <Segmented
            label="Receiver input"
            value={load}
            onChange={setLoad}
            options={[
              { value: '0', label: 'Low-Z' },
              { value: '250', label: '250 Ω' },
              { value: '500', label: '2×250 Ω' },
            ]}
          />
          <Segmented
            label="Hazardous-area barrier"
            value={barrier}
            onChange={setBarrier}
            options={[
              { value: 'none', label: 'None' },
              { value: 'isolator', label: 'Isolator' },
              { value: 'zener', label: 'Zener' },
            ]}
          />
          <Slider label="Cable length (one way)" value={length} min={0} max={5000} step={50} decimals={0} unit="m" onChange={setLength} />
          <Segmented
            label="Cable size (mm²)"
            value={area}
            onChange={setArea}
            options={['0.5', '0.75', '1.0', '1.5'].map((a) => ({ value: a, label: a }))}
          />
          <Slider label="Transmitter lift-off voltage" value={liftOff} min={9} max={16} step={0.5} decimals={1} unit="V" onChange={setLiftOff} hint="From the transmitter datasheet (often 10.5–12 V)" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Total loop R" value={totalOhms.toFixed(0)} unit="Ω" />
        <Readout label="Cable R (both cores)" value={cableOhms.toFixed(1)} unit="Ω" />
        <Readout label="Volts at 22 mA" value={vTx.toFixed(2)} unit="V" tone={ok ? 'ok' : 'fault'} big />
        <Readout label="Max cable length" value={maxLen > 99999 ? '>100 km' : `${(maxLen / 1000).toFixed(2)}`} unit={maxLen > 99999 ? undefined : 'km'} />
      </div>
      <div className="px-5 pb-5">
        {ok ? (
          <Insight tone="ok" title="This loop works ✓">
            Even at 22 mA (fail-high plus margin) the transmitter still has {vTx.toFixed(1)} V, above its {liftOff} V minimum. Maximum allowed
            loop resistance at this supply: <b>{maxLoad.toFixed(0)} Ω</b>; you are using {totalOhms.toFixed(0)} Ω.
          </Insight>
        ) : (
          <Insight tone="fault" title="This loop will fail at high current ✗">
            Above about <b>{clipMa.toFixed(1)} mA</b> the transmitter runs out of voltage. The signal clips there, so you never see 20 mA (or the
            21 mA failure signal). Fix it with a higher supply, less load resistance, a bigger cable, or a transmitter with a lower lift-off voltage.
          </Insight>
        )}
        {barrier !== 'none' && (
          <p className="mt-2 text-xs text-steel">
            {barrier === 'zener'
              ? 'Zener barrier modelled as ≈340 Ω end-to-end. Check the barrier datasheet.'
              : 'Isolating barrier modelled as supplying ≈16 V to the field from 24 V. Check the isolator datasheet.'}
          </p>
        )}
      </div>
    </LabFrame>
  );
}

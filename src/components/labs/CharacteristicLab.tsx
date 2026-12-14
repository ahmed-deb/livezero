import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { LinePlot, sample } from '@/components/charts/LinePlot';
import { Insight, LabFrame, LabLabel } from './LabFrame';
import { inherent, installed, installedGain, type Characteristic } from '@/engine/valves/characteristics';

const NAMES: Record<Characteristic, string> = { linear: 'Linear', 'equal-percentage': 'Equal %', 'quick-opening': 'Quick opening' };
const COLORS: Record<Characteristic, string> = { linear: brand.navy, 'equal-percentage': brand.live, 'quick-opening': brand.warn };

export default function CharacteristicLab() {
  const [c, setC] = useState<Characteristic>('equal-percentage');
  const [N, setN] = useState(0.25);
  const [x, setX] = useState(50);
  const xi = x / 100;
  const qInh = inherent(c, xi);
  const qIns = installed(c, xi, N);
  const gain = installedGain(c, Math.min(Math.max(xi, 0.02), 0.98), N);

  return (
    <LabFrame number="6.1" title="Valve characteristics: inherent vs installed" badge="authority N = ΔP valve / ΔP system">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-4 lg:border-r lg:border-b-0">
          <LabLabel>Flow vs travel · dashed = inherent (test bench) · solid = installed (your plant)</LabLabel>
          <LinePlot
            ariaLabel="Relative flow against valve travel"
            x={{ min: 0, max: 100, label: 'Valve travel (%)' }}
            y={{ min: 0, max: 100, label: 'Flow (% of max)' }}
            series={[
              ...(Object.keys(NAMES) as Characteristic[])
                .filter((k) => k !== c)
                .map((k) => ({ points: sample((t) => installed(k, t / 100, N) * 100, 0, 100, 100), color: COLORS[k], width: 1.2, opacity: 0.3 })),
              { points: sample((t) => inherent(c, t / 100) * 100, 0, 100, 100), color: COLORS[c], dash: '6 4', width: 2, label: `${NAMES[c]}, inherent` },
              { points: sample((t) => installed(c, t / 100, N) * 100, 0, 100, 100), color: COLORS[c], width: 3.5, label: `${NAMES[c]}, installed` },
              { points: [[0, 0], [100, 100]], color: brand.mist, width: 1, dash: '2 3' },
            ]}
            markers={[{ x, y: qIns * 100, color: COLORS[c], label: `${(qIns * 100).toFixed(0)} %` }]}
            legend
            height={320}
          />
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Segmented
            label="Trim characteristic"
            value={c}
            onChange={setC}
            columns={1}
            options={(Object.keys(NAMES) as Characteristic[]).map((k) => ({ value: k, label: NAMES[k] }))}
          />
          <Slider label="Valve authority N" value={N} min={0.05} max={1} step={0.01} onChange={setN} hint="1 = all the pressure drop is across the valve" />
          <Slider label="Valve travel" value={x} min={0} max={100} step={1} decimals={0} unit="%" onChange={setX} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Inherent flow" value={(qInh * 100).toFixed(1)} unit="%" />
        <Readout label="Installed flow" value={(qIns * 100).toFixed(1)} unit="%" tone="live" big />
        <Readout label="Process gain here" value={gain.toFixed(2)} tone={gain > 2 || gain < 0.4 ? 'warn' : 'ok'} />
        <Readout label="Authority" value={(N * 100).toFixed(0)} unit="%" />
      </div>
      <div className="px-5 pb-5">
        <Insight tone="live" title="Why equal-percentage is the usual choice">
          In a real system, pipes and equipment take a growing share of the pressure as flow rises, so the valve's ΔP falls. That bends the
          curve upwards. A <b>linear</b> trim with low authority behaves like quick-opening: huge gain near closed, almost none near open, so
          the loop is hard to tune. An <b>equal-%</b> trim bends the other way, so its installed curve ends up close to straight. Rule of thumb:
          linear when the valve takes most of the ΔP (N &gt; 0.5), equal-% otherwise; quick-opening for on/off duty.
        </Insight>
      </div>
    </LabFrame>
  );
}

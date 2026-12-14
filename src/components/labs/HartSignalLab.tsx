import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { LinePlot } from '@/components/charts/LinePlot';
import { Insight, LabFrame, LabLabel } from './LabFrame';
import { averageMa, byteToBits, fskWaveform, hex } from '@/engine/hart/hart';

const BYTES = [
  { value: 0xff, label: 'FF (preamble)' },
  { value: 0x02, label: '02 (delimiter)' },
  { value: 0x01, label: '01 (command 1)' },
  { value: 0x55, label: '55 (0101 0101)' },
];

export default function HartSignalLab() {
  const [dc, setDc] = useState(12);
  const [byteIdx, setByteIdx] = useState('3');
  const [hartOn, setHartOn] = useState<'on' | 'off'>('on');
  const b = BYTES[Number(byteIdx)].value;
  const bits = byteToBits(b);
  const wave = hartOn === 'on' ? fskWaveform(bits, dc, 48) : bits.flatMap((_, i) => Array.from({ length: 48 }, (__, k) => [(i * 48 + k) / 1200 / 48, dc] as [number, number]));
  const tEnd = bits.length / 1200;
  const avg = averageMa(wave);
  const labels = ['start', 'b0', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'parity', 'stop'];

  return (
    <LabFrame number="7.1" title="HART: digital data riding on 4–20 mA" badge="Bell 202 FSK · 1200 Hz = 1 · 2200 Hz = 0">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-4 lg:border-r lg:border-b-0">
          <LabLabel>Loop current while one byte is sent (≈ 9.2 ms)</LabLabel>
          <LinePlot
            ariaLabel="Loop current with HART FSK signal"
            x={{ min: 0, max: tEnd, ticks: [], label: 'time →' }}
            y={{ min: dc - 0.8, max: dc + 0.8, label: 'mA', ticks: [dc - 0.5, dc, dc + 0.5], format: (v) => v.toFixed(1) }}
            series={[{ points: wave, color: brand.navy, width: 1.6 }]}
            hLines={[{ y: dc, color: brand.live, label: `analog value ${dc.toFixed(2)} mA`, dash: '6 3' }]}
            vBands={bits.map((bit, i) => ({ from: (i / bits.length) * tEnd, to: ((i + 1) / bits.length) * tEnd, color: bit ? brand.live : brand.warn, opacity: i % 2 ? 0.08 : 0.14 }))}
            height={240}
          />
          <div className="mt-1 grid gap-0.5 text-center font-mono text-[11px]" style={{ gridTemplateColumns: `repeat(${bits.length}, minmax(0, 1fr))`, marginLeft: '8.3%', marginRight: '2.3%' }}>
            {bits.map((bit, i) => (
              <span key={i} className={`rounded py-0.5 ${bit ? 'bg-live/20 text-navy' : 'bg-warn/25 text-navy'}`}>
                {bit}
                <span className="block text-[9px] text-steel">{labels[i]}</span>
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Slider label="Analog loop current" value={dc} min={4} max={20} step={0.1} unit="mA" onChange={setDc} />
          <Segmented label="Byte being sent" value={byteIdx} onChange={setByteIdx} columns={2} options={BYTES.map((x, i) => ({ value: String(i), label: x.label }))} />
          <Segmented label="HART communication" value={hartOn} onChange={setHartOn} options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Byte" value={`0x${hex(b)}`} />
        <Readout label="Bits on the wire" value={String(bits.length)} />
        <Readout label="Average current" value={avg.toFixed(3)} unit="mA" tone="live" big />
        <Readout label="Peak swing" value={hartOn === 'on' ? '±0.5' : '0'} unit="mA" />
      </div>
      <div className="px-5 pb-5">
        <Insight tone="live" title="The DCS never notices the HART signal">
          The FSK sine wave is symmetrical, so its average is zero. The analog card filters it out and reads {avg.toFixed(2)} mA, the same as
          without HART. Meanwhile a HART modem decodes the frequencies: <b>1200 Hz = 1</b>, <b>2200 Hz = 0</b>, at 1200 bit/s. Each byte is
          sent with a start bit, 8 data bits (least significant first), an <b>odd parity</b> bit and a stop bit.
        </Insight>
      </div>
    </LabFrame>
  );
}

import { brand } from '@/components/brand/tokens';
import { NE43, OPEN_LOOP_MAX_MA, type SignalStandard } from '@/engine/signals/scaling';

interface Zone {
  from: number;
  to: number;
  color: string;
  label?: string;
}

const MAX = 24;

const zones420: Zone[] = [
  { from: 0, to: OPEN_LOOP_MAX_MA, color: brand.fault },
  { from: OPEN_LOOP_MAX_MA, to: NE43.failLowMax, color: brand.fault, label: 'Fault' },
  { from: NE43.failLowMax, to: NE43.measureMin, color: brand.mist },
  { from: NE43.measureMin, to: 4, color: brand.warn },
  { from: 4, to: 20, color: brand.live, label: 'Measurement 4–20 mA' },
  { from: 20, to: NE43.measureMax, color: brand.warn },
  { from: NE43.measureMax, to: NE43.failHighMin, color: brand.mist },
  { from: NE43.failHighMin, to: MAX, color: brand.fault, label: 'Fault' },
];

const zones020: Zone[] = [
  { from: 0, to: 20, color: brand.steel, label: 'Measurement 0–20 mA (no fault band)' },
  { from: 20, to: MAX, color: brand.mist },
];

interface SignalScaleProps {
  ma: number;
  standard: SignalStandard;
}

/** Horizontal 0–24 mA scale with NAMUR NE 43 zones and a needle at the present current. */
export function SignalScale({ ma, standard }: SignalScaleProps) {
  const W = 600;
  const x = (v: number) => 10 + (Math.min(Math.max(v, 0), MAX) / MAX) * (W - 20);
  const zones = standard === '4-20' ? zones420 : zones020;
  const ticks = standard === '4-20' ? [0, 3.6, 4, 12, 20, 21, 24] : [0, 10, 20, 24];

  return (
    <svg viewBox={`0 0 ${W} 74`} className="w-full" role="img" aria-label={`Loop current ${ma.toFixed(2)} mA on a 0 to 24 mA scale`}>
      {zones.map((z, i) => (
        <g key={i}>
          <rect x={x(z.from)} y={22} width={Math.max(0, x(z.to) - x(z.from))} height={14} fill={z.color} opacity={0.85} />
          {z.label && x(z.to) - x(z.from) > 40 && Math.abs((x(z.from) + x(z.to)) / 2 - x(ma)) > 70 && (
            <text x={(x(z.from) + x(z.to)) / 2} y={16} textAnchor="middle" fontSize={11} fill={brand.navySoft}>
              {z.label}
            </text>
          )}
        </g>
      ))}
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={36} y2={42} stroke={brand.navySoft} />
          <text x={x(t)} y={55} textAnchor="middle" fontSize={10.5} fill={brand.steel} fontFamily="IBM Plex Mono, monospace">
            {t}
          </text>
        </g>
      ))}
      {/* Needle */}
      <g style={{ transform: `translateX(${x(ma)}px)`, transition: 'transform 120ms linear' }}>
        <polygon points="-6,8 6,8 0,20" fill={brand.navy} />
        <line x1={0} x2={0} y1={20} y2={40} stroke={brand.navy} strokeWidth={2} />
      </g>
      <text x={W - 10} y={70} textAnchor="end" fontSize={10} fill={brand.steel}>
        mA
      </text>
    </svg>
  );
}

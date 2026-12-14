import { brand } from '@/components/brand/tokens';

interface TrendChartProps {
  /** Samples, oldest first. */
  samples: number[];
  /** Number of sample slots across the chart (fixes the time window). */
  capacity: number;
  min?: number;
  max?: number;
  /** Horizontal reference lines, e.g. 4 / 12 / 20 mA. */
  gridLines?: number[];
  /** Shade a band where values are invalid (e.g. below 3.6 mA). */
  badBelow?: number;
  badAbove?: number;
  unit?: string;
  windowLabel?: string;
  height?: number;
}

/** Lightweight SVG trend — a DCS-style strip chart. */
export function TrendChart({
  samples,
  capacity,
  min = 0,
  max = 24,
  gridLines = [],
  badBelow,
  badAbove,
  unit = '',
  windowLabel,
  height = 150,
}: TrendChartProps) {
  const W = 600;
  const H = height;
  const padL = 34;
  const padR = 8;
  const padT = 8;
  const padB = 20;
  const y = (v: number) => padT + (1 - (Math.min(Math.max(v, min), max) - min) / (max - min)) * (H - padT - padB);
  const x = (i: number) => padL + (i / (capacity - 1)) * (W - padL - padR);
  const offset = capacity - samples.length;
  const points = samples.map((v, i) => `${x(i + offset).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = samples[samples.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Trend of loop current${last !== undefined ? `, now ${last.toFixed(2)} ${unit}` : ''}`}>
      <rect x={padL} y={padT} width={W - padL - padR} height={H - padT - padB} fill={brand.navy} rx={4} />
      {badBelow !== undefined && (
        <rect x={padL} y={y(badBelow)} width={W - padL - padR} height={y(min) - y(badBelow)} fill={brand.fault} opacity={0.18} />
      )}
      {badAbove !== undefined && (
        <rect x={padL} y={y(max)} width={W - padL - padR} height={y(badAbove) - y(max)} fill={brand.fault} opacity={0.18} />
      )}
      {gridLines.map((g) => (
        <g key={g}>
          <line x1={padL} x2={W - padR} y1={y(g)} y2={y(g)} stroke={brand.navySoft} strokeDasharray="3 4" />
          <text x={padL - 6} y={y(g) + 3.5} textAnchor="end" fontSize={10.5} fill={brand.steel} fontFamily="IBM Plex Mono, monospace">
            {g}
          </text>
        </g>
      ))}
      {samples.length > 1 && (
        <polyline points={points} fill="none" stroke={brand.live} strokeWidth={2} strokeLinejoin="round" />
      )}
      {last !== undefined && <circle cx={x(capacity - 1)} cy={y(last)} r={3.5} fill={brand.live} />}
      <text x={padL} y={H - 5} fontSize={10.5} fill={brand.steel}>
        {windowLabel ?? ''}
      </text>
      <text x={W - padR} y={H - 5} textAnchor="end" fontSize={10.5} fill={brand.steel}>
        now
      </text>
    </svg>
  );
}

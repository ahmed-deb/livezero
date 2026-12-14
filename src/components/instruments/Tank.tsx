import { useId } from 'react';
import { brand } from '@/components/brand/tokens';

interface TankProps {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Fill fraction 0–1. */
  fill: number;
  tag?: string;
  /** Optional marks drawn on the tank wall, as fractions of height (e.g. URV line). */
  marks?: { at: number; label: string }[];
}

/** Vertical process tank, SVG group. Use inside a parent <svg>. */
export function Tank({ x, y, width, height, fill, tag, marks = [] }: TankProps) {
  const f = Math.min(Math.max(fill, 0), 1);
  const liquidH = f * (height - 6);
  const r = 14;
  const uid = useId().replace(/:/g, '');
  const clipId = `lz-tank-clip-${uid}`;
  const gradId = `lz-liquid-${uid}`;
  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <rect x={x + 3} y={y + 3} width={width - 6} height={height - 6} rx={r - 3} />
        </clipPath>
        <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#5DADE2" />
          <stop offset="1" stopColor="#2E86C1" />
        </linearGradient>
      </defs>
      <rect x={x} y={y} width={width} height={height} rx={r} fill={brand.white} stroke={brand.navy} strokeWidth={3} />
      <g clipPath={`url(#${clipId})`}>
        <rect
          x={x}
          width={width}
          y={y + height - 3 - liquidH}
          height={liquidH + 3}
          fill={`url(#${gradId})`}
          style={{ transition: 'y 150ms linear, height 150ms linear' }}
        />
      </g>
      {marks.map((m) => {
        const my = y + height - 3 - m.at * (height - 6);
        return (
          <g key={m.label}>
            <line x1={x - 8} x2={x + 10} y1={my} y2={my} stroke={brand.steel} strokeWidth={1.5} />
            <text x={x - 11} y={my + 4} textAnchor="end" fontSize={11} fill={brand.steel} fontFamily="IBM Plex Mono, monospace">
              {m.label}
            </text>
          </g>
        );
      })}
      {tag && (
        <text x={x + width / 2} y={y - 10} textAnchor="middle" fontSize={13} fontWeight={600} fill={brand.navy}>
          {tag}
        </text>
      )}
    </g>
  );
}

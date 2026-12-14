import { brand } from '@/components/brand/tokens';

interface GaugeProps {
  label: string;
  value: number;
  min: number;
  max: number;
  /** Text under the value, e.g. "bar(g)". */
  unit: string;
  /** Number of major divisions. */
  divisions?: number;
  decimals?: number;
  /** Shade the part of the scale below this value (e.g. vacuum on a compound gauge). */
  shadeBelow?: number;
  /** Width in px (the gauge is square). */
  size?: number;
}

/** Bourdon-style dial gauge with a 270° scale. Standalone <svg>. */
export function Gauge({ label, value, min, max, unit, divisions = 5, decimals = 2, shadeBelow, size = 170 }: GaugeProps) {
  const cx = 80;
  const cy = 80;
  const r = 62;
  const start = 135; // degrees, measured clockwise from +x axis (SVG)
  const sweep = 270;
  const clamped = Math.min(Math.max(value, min), max);
  const angle = (v: number) => start + ((v - min) / (max - min)) * sweep;
  const pt = (deg: number, rad: number) => {
    const a = (deg * Math.PI) / 180;
    return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)] as const;
  };
  const arc = (from: number, to: number, rad: number) => {
    const [x1, y1] = pt(angle(from), rad);
    const [x2, y2] = pt(angle(to), rad);
    const large = angle(to) - angle(from) > 180 ? 1 : 0;
    return `M${x1} ${y1} A${rad} ${rad} 0 ${large} 1 ${x2} ${y2}`;
  };
  const ticks = Array.from({ length: divisions + 1 }, (_, i) => min + (i * (max - min)) / divisions);
  const minor = Array.from({ length: divisions * 5 + 1 }, (_, i) => min + (i * (max - min)) / (divisions * 5));
  const [nx, ny] = pt(angle(clamped), r - 12);
  const fmt = (v: number) => (Math.abs(v) < 1e-9 ? '0' : Number.isInteger(v) ? String(v) : v.toFixed(1));

  return (
    <figure className="flex flex-col items-center">
      <svg viewBox="0 0 160 160" width={size} height={size} role="img" aria-label={`${label}: ${value.toFixed(decimals)} ${unit}`}>
        <circle cx={cx} cy={cy} r={76} fill={brand.navySoft} />
        <circle cx={cx} cy={cy} r={71} fill={brand.white} />
        {shadeBelow !== undefined && shadeBelow > min && (
          <path d={arc(min, Math.min(shadeBelow, max), r - 3)} stroke={brand.warn} strokeWidth={6} fill="none" opacity={0.55} />
        )}
        {minor.map((t, i) => {
          const [x1, y1] = pt(angle(t), r);
          const [x2, y2] = pt(angle(t), r - 4);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={brand.steel} strokeWidth={0.8} />;
        })}
        {ticks.map((t, i) => {
          const [x1, y1] = pt(angle(t), r);
          const [x2, y2] = pt(angle(t), r - 9);
          const [tx, ty] = pt(angle(t), r - 19);
          return (
            <g key={i}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={brand.navy} strokeWidth={1.6} />
              <text x={tx} y={ty + 3.5} textAnchor="middle" fontSize={10} fill={brand.navy} fontFamily="IBM Plex Mono, monospace">
                {fmt(t)}
              </text>
            </g>
          );
        })}
        <text x={cx} y={cy + 30} textAnchor="middle" fontSize={9} fill={brand.steel}>
          {unit}
        </text>
        <line
          x1={cx}
          y1={cy}
          x2={nx}
          y2={ny}
          stroke={brand.fault}
          strokeWidth={2.5}
          strokeLinecap="round"
          style={{ transition: 'all 200ms ease-out' }}
        />
        <circle cx={cx} cy={cy} r={5} fill={brand.navy} />
        <text x={cx} y={cy + 52} textAnchor="middle" fontSize={13} fontWeight={500} fill={brand.navy} fontFamily="IBM Plex Mono, monospace">
          {value.toFixed(decimals)}
        </text>
      </svg>
      <figcaption className="mt-1 text-center text-sm font-medium text-navy">{label}</figcaption>
    </figure>
  );
}

import { brand } from '@/components/brand/tokens';

export interface Series {
  points: [number, number][];
  color?: string;
  width?: number;
  dash?: string;
  label?: string;
  opacity?: number;
}

export interface Marker {
  x: number;
  y: number;
  color?: string;
  label?: string;
  r?: number;
}

interface Axis {
  min: number;
  max: number;
  label?: string;
  ticks?: number[];
  format?: (v: number) => string;
}

interface LinePlotProps {
  x: Axis;
  y: Axis;
  series: Series[];
  markers?: Marker[];
  /** Horizontal shaded bands (in y units). */
  hBands?: { from: number; to: number; color: string; label?: string; opacity?: number }[];
  /** Vertical shaded bands (in x units). */
  vBands?: { from: number; to: number; color: string; label?: string; opacity?: number }[];
  hLines?: { y: number; color?: string; label?: string; dash?: string }[];
  vLines?: { x: number; color?: string; label?: string; dash?: string }[];
  height?: number;
  ariaLabel: string;
  /** Show a small legend for series that have labels. */
  legend?: boolean;
}

const defaultTicks = (min: number, max: number, n = 5) => Array.from({ length: n + 1 }, (_, i) => min + ((max - min) * i) / n);
const defaultFmt = (v: number) => {
  const a = Math.abs(v);
  if (a === 0) return '0';
  if (a >= 1000) return v.toFixed(0);
  if (a >= 10) return v.toFixed(0);
  if (a >= 1) return Number(v.toFixed(1)).toString();
  return Number(v.toFixed(2)).toString();
};

/** General-purpose SVG XY plot used by many labs. */
export function LinePlot({ x, y, series, markers = [], hBands = [], vBands = [], hLines = [], vLines = [], height = 240, ariaLabel, legend }: LinePlotProps) {
  const W = 600;
  const H = height;
  const pad = { l: 50, r: 14, t: 14, b: x.label ? 40 : 26 };
  const sx = (v: number) => pad.l + ((v - x.min) / (x.max - x.min)) * (W - pad.l - pad.r);
  const sy = (v: number) => pad.t + (1 - (v - y.min) / (y.max - y.min)) * (H - pad.t - pad.b);
  const cy = (v: number) => Math.min(Math.max(v, y.min), y.max);
  const xt = x.ticks ?? defaultTicks(x.min, x.max);
  const yt = y.ticks ?? defaultTicks(y.min, y.max, 4);
  const fx = x.format ?? defaultFmt;
  const fy = y.format ?? defaultFmt;
  const labelled = series.filter((s) => s.label);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={ariaLabel}>
      <defs>
        <clipPath id={`clip-${ariaLabel.length}-${H}`}>
          <rect x={pad.l} y={pad.t} width={W - pad.l - pad.r} height={H - pad.t - pad.b} />
        </clipPath>
      </defs>
      {hBands.map((b, i) => (
        <g key={`hb${i}`}>
          <rect
            x={pad.l}
            width={W - pad.l - pad.r}
            y={sy(cy(Math.max(b.from, b.to)))}
            height={Math.abs(sy(cy(b.from)) - sy(cy(b.to)))}
            fill={b.color}
            opacity={b.opacity ?? 0.14}
          />
          {b.label && (
            <text x={W - pad.r - 4} y={sy(cy(Math.max(b.from, b.to))) + 12} textAnchor="end" fontSize={10.5} fill={b.color}>
              {b.label}
            </text>
          )}
        </g>
      ))}
      {vBands.map((b, i) => (
        <g key={`vb${i}`}>
          <rect
            y={pad.t}
            height={H - pad.t - pad.b}
            x={sx(Math.max(Math.min(b.from, b.to), x.min))}
            width={Math.max(0, sx(Math.min(Math.max(b.from, b.to), x.max)) - sx(Math.max(Math.min(b.from, b.to), x.min)))}
            fill={b.color}
            opacity={b.opacity ?? 0.14}
          />
          {b.label && (
            <text x={sx(Math.max(Math.min(b.from, b.to), x.min)) + 4} y={pad.t + 12} fontSize={10.5} fill={b.color}>
              {b.label}
            </text>
          )}
        </g>
      ))}
      {yt.map((t) => (
        <g key={`y${t}`}>
          <line x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} stroke={brand.cloud} />
          <text x={pad.l - 6} y={sy(t) + 3.5} textAnchor="end" fontSize={10.5} fill={brand.steel} fontFamily="IBM Plex Mono, monospace">
            {fy(t)}
          </text>
        </g>
      ))}
      {xt.map((t) => (
        <text key={`x${t}`} x={sx(t)} y={H - pad.b + 15} textAnchor="middle" fontSize={10.5} fill={brand.steel} fontFamily="IBM Plex Mono, monospace">
          {fx(t)}
        </text>
      ))}
      <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke={brand.mist} />
      <line x1={pad.l} x2={pad.l} y1={pad.t} y2={H - pad.b} stroke={brand.mist} />
      {x.label && (
        <text x={(pad.l + W - pad.r) / 2} y={H - 6} textAnchor="middle" fontSize={11} fill={brand.navySoft}>
          {x.label}
        </text>
      )}
      {y.label && (
        <text x={pad.l + 4} y={pad.t - 3} fontSize={11} fill={brand.navySoft}>
          {y.label}
        </text>
      )}
      <g clipPath={`url(#clip-${ariaLabel.length}-${H})`}>
        {hLines.map((l, i) => (
          <g key={`hl${i}`}>
            <line x1={pad.l} x2={W - pad.r} y1={sy(l.y)} y2={sy(l.y)} stroke={l.color ?? brand.steel} strokeDasharray={l.dash ?? '5 4'} strokeWidth={1.5} />
            {l.label && (
              <text x={pad.l + 6} y={sy(l.y) - 4} fontSize={10.5} fill={l.color ?? brand.steel}>
                {l.label}
              </text>
            )}
          </g>
        ))}
        {vLines.map((l, i) => (
          <g key={`vl${i}`}>
            <line x1={sx(l.x)} x2={sx(l.x)} y1={pad.t} y2={H - pad.b} stroke={l.color ?? brand.steel} strokeDasharray={l.dash ?? '5 4'} strokeWidth={1.5} />
            {l.label && (
              <text x={sx(l.x) + 4} y={pad.t + 24} fontSize={10.5} fill={l.color ?? brand.steel}>
                {l.label}
              </text>
            )}
          </g>
        ))}
        {series.map((s, i) => (
          <polyline
            key={`s${i}`}
            points={s.points.map(([a, b]) => `${sx(a).toFixed(1)},${sy(b).toFixed(1)}`).join(' ')}
            fill="none"
            stroke={s.color ?? brand.live}
            strokeWidth={s.width ?? 2.5}
            strokeDasharray={s.dash}
            strokeLinejoin="round"
            opacity={s.opacity ?? 1}
          />
        ))}
      </g>
      {markers.map((m, i) => (
        <g key={`m${i}`}>
          <circle cx={sx(m.x)} cy={sy(cy(m.y))} r={m.r ?? 5} fill={m.color ?? brand.navy} stroke={brand.white} strokeWidth={1.5} />
          {m.label && (
            <text x={sx(m.x) + 8} y={sy(cy(m.y)) - 7} fontSize={11} fontWeight={600} fill={m.color ?? brand.navy}>
              {m.label}
            </text>
          )}
        </g>
      ))}
      {legend && labelled.length > 0 && (
        <g transform={`translate(${pad.l + 10} ${pad.t + 6})`}>
          {labelled.map((s, i) => (
            <g key={i} transform={`translate(0 ${i * 16})`}>
              <line x1={0} x2={18} y1={5} y2={5} stroke={s.color ?? brand.live} strokeWidth={3} strokeDasharray={s.dash} />
              <text x={24} y={9} fontSize={11} fill={brand.navySoft}>
                {s.label}
              </text>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

/** Sample a function into plot points. */
export function sample(f: (x: number) => number, min: number, max: number, n = 120): [number, number][] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const xv = min + ((max - min) * i) / n;
    return [xv, f(xv)] as [number, number];
  });
}

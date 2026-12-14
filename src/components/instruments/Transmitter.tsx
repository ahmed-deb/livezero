import { brand } from '@/components/brand/tokens';

interface TransmitterProps {
  /** Centre of the housing. */
  cx: number;
  cy: number;
  tag: string;
  /** Small LCD text, e.g. "12.00 mA". */
  display?: string;
  status?: 'ok' | 'fault' | 'off';
}

/**
 * Generic 2-wire field transmitter (housing + LCD + terminals on the right).
 * Terminal positions: (+) at (cx+36, cy-8), (−) at (cx+36, cy+12).
 */
export function Transmitter({ cx, cy, tag, display, status = 'ok' }: TransmitterProps) {
  const led = status === 'ok' ? brand.ok : status === 'fault' ? brand.fault : brand.steel;
  return (
    <g>
      {/* neck to process */}
      <rect x={cx - 42} y={cy + 2} width={16} height={10} fill={brand.mist} stroke={brand.navy} strokeWidth={1.5} />
      {/* housing */}
      <rect x={cx - 28} y={cy - 26} width={60} height={52} rx={10} fill={brand.navySoft} stroke={brand.navy} strokeWidth={2} />
      {/* LCD */}
      <rect x={cx - 20} y={cy - 17} width={44} height={20} rx={3} fill="#D5F5E3" />
      <text x={cx + 2} y={cy - 3} textAnchor="middle" fontSize={9.5} fontFamily="IBM Plex Mono, monospace" fill={brand.navy}>
        {display ?? ''}
      </text>
      <circle cx={cx + 22} cy={cy + 15} r={3} fill={led} />
      {/* terminals */}
      <circle cx={cx + 36} cy={cy - 8} r={4} fill={brand.white} stroke={brand.navy} strokeWidth={1.5} />
      <circle cx={cx + 36} cy={cy + 12} r={4} fill={brand.white} stroke={brand.navy} strokeWidth={1.5} />
      <text x={cx + 44} y={cy - 12} fontSize={10} fontWeight={600} fill={brand.navy}>+</text>
      <text x={cx + 44} y={cy + 24} fontSize={10} fontWeight={600} fill={brand.navy}>−</text>
      {/* ISA-style tag bubble */}
      <circle cx={cx + 2} cy={cy + 52} r={18} fill={brand.white} stroke={brand.navy} strokeWidth={1.5} />
      <text x={cx + 2} y={cy + 49} textAnchor="middle" fontSize={9} fontWeight={600} fill={brand.navy}>
        {tag.split('-')[0]}
      </text>
      <text x={cx + 2} y={cy + 59} textAnchor="middle" fontSize={8.5} fill={brand.navy}>
        {tag.split('-')[1] ?? ''}
      </text>
    </g>
  );
}

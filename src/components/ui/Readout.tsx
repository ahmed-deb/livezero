export type Tone = 'neutral' | 'live' | 'warn' | 'fault' | 'ok';

const toneClass: Record<Tone, string> = {
  neutral: 'text-navy',
  live: 'text-[#12876f]',
  warn: 'text-[#b9740a]',
  fault: 'text-fault',
  ok: 'text-ok',
};

interface ReadoutProps {
  label: string;
  value: string;
  unit?: string;
  tone?: Tone;
  big?: boolean;
  /** Use monospace digits (default) or normal text for word values. */
  mono?: boolean;
}

/** A labelled numeric value, like a field indicator or a DCS faceplate value. */
export function Readout({ label, value, unit, tone = 'neutral', big = false, mono = true }: ReadoutProps) {
  return (
    <div className="flex flex-col">
      <span className="text-xs font-medium uppercase tracking-wide text-steel">{label}</span>
      <span
        className={`${mono ? 'tabular font-mono' : 'leading-snug'} ${big ? 'text-3xl' : mono ? 'text-xl' : 'text-base mt-1'} font-medium ${toneClass[tone]}`}
      >
        {value}
        {unit && <span className="ml-1 text-sm text-steel">{unit}</span>}
      </span>
    </div>
  );
}

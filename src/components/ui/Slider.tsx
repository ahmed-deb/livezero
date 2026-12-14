import { useId } from 'react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  decimals?: number;
  onChange: (value: number) => void;
  /** Optional helper line under the slider. */
  hint?: string;
}

/** Labelled range input with a live numeric readout. */
export function Slider({ label, value, min, max, step = 0.01, unit, decimals = 2, onChange, hint }: SliderProps) {
  const id = useId();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-navy">
          {label}
        </label>
        <output htmlFor={id} className="tabular font-mono text-sm text-navy">
          {value.toFixed(decimals)}
          {unit && <span className="ml-1 text-steel">{unit}</span>}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="lz-range h-2 w-full cursor-pointer appearance-none rounded-full"
        style={{
          background: `linear-gradient(to right, var(--color-live) ${pct}%, var(--color-mist) ${pct}%)`,
        }}
      />
      {hint && <p className="text-xs text-steel">{hint}</p>}
      <style>{`
        .lz-range::-webkit-slider-thumb { appearance:none; width:18px; height:18px; border-radius:9999px;
          background:#fff; border:3px solid var(--color-navy); box-shadow:0 1px 3px rgb(0 0 0 / .25); }
        .lz-range::-moz-range-thumb { width:14px; height:14px; border-radius:9999px;
          background:#fff; border:3px solid var(--color-navy); }
        .lz-range:focus-visible { outline: 2px solid var(--color-live); outline-offset: 4px; }
      `}</style>
    </div>
  );
}

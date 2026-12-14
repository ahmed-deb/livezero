interface Option<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Lay options out in a fixed grid instead of a single row. */
  columns?: number;
}

/** A row of mutually exclusive buttons (radio group). */
export function Segmented<T extends string>({ label, options, value, onChange, columns }: SegmentedProps<T>) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium text-navy">{label}</legend>
      <div
        className={columns ? 'grid gap-1 rounded-lg bg-cloud p-1' : 'flex flex-wrap gap-1 rounded-lg bg-cloud p-1'}
        style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
      >
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(o.value)}
              className={[
                'flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition-colors',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-live',
                active ? 'bg-navy text-white shadow-sm' : 'text-navy-soft hover:bg-white',
              ].join(' ')}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

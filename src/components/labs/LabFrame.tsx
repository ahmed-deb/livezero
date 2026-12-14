import type { ReactNode } from 'react';
import type { Tone } from '@/components/ui/Readout';

/** Shared outer card for every lab: navy header with lab number, title and a badge. */
export function LabFrame({ number, title, badge, children }: { number: string; title: string; badge?: string; children: ReactNode }) {
  return (
    <section className="not-prose my-10 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-mist/70 xl:-mx-32">
      <header className="flex flex-wrap items-center justify-between gap-2 bg-navy px-5 py-3 text-white">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-live">Lab {number}</p>
          <h3 className="text-lg font-semibold">{title}</h3>
        </div>
        {badge && <span className="rounded-full bg-navy-soft px-3 py-1 font-mono text-xs text-mist">{badge}</span>}
      </header>
      {children}
    </section>
  );
}

const toneBox: Record<Tone, string> = {
  fault: 'border-fault bg-fault/8',
  warn: 'border-warn bg-warn/10',
  ok: 'border-ok bg-ok/10',
  live: 'border-live bg-live/10',
  neutral: 'border-mist bg-cloud',
};

/** The coloured explanation box under a lab. */
export function Insight({ tone, title, children }: { tone: Tone; title: string; children: ReactNode }) {
  return (
    <div className={`rounded-xl border-l-4 px-4 py-3 ${toneBox[tone]}`} aria-live="polite">
      <p className="font-semibold text-navy">{title}</p>
      <div className="mt-1 text-sm leading-relaxed text-navy-soft">{children}</div>
    </div>
  );
}

/** Small section label used inside labs. */
export function LabLabel({ children }: { children: ReactNode }) {
  return <p className="mb-1 text-xs font-medium uppercase tracking-wide text-steel">{children}</p>;
}

/** Button styles used across labs. */
export function LabButton({
  children,
  onClick,
  disabled,
  variant = 'primary',
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        'rounded-lg px-4 py-2 text-sm font-semibold transition',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-live',
        'disabled:cursor-not-allowed disabled:opacity-40',
        variant === 'primary' ? 'bg-navy text-white hover:bg-navy-soft' : 'bg-cloud text-navy ring-1 ring-mist hover:bg-white',
      ].join(' ')}
    >
      {children}
    </button>
  );
}

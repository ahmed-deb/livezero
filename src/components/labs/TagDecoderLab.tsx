import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Segmented } from '@/components/ui/Segmented';
import { Insight, LabFrame, LabLabel } from './LabFrame';
import { KIND_TEXT, LOCATION_TEXT, decodeTag, type Kind, type Location, type TagPart } from '@/engine/drawings/isa';

const EXAMPLES = ['FT-101', 'PDIC-205', 'LSHH-301', 'TE-412', 'PSV-401', 'FQI-17', 'TIC-220', 'LAL-55', 'FY-101', 'ZSC-901'];

const roleStyle: Record<TagPart['role'], string> = {
  variable: 'bg-navy text-white',
  'variable-modifier': 'bg-navy-soft text-white',
  function: 'bg-live text-navy',
  'function-modifier': 'bg-warn text-navy',
};
const roleName: Record<TagPart['role'], string> = {
  variable: 'Measured variable',
  'variable-modifier': 'Variable modifier',
  function: 'Function',
  'function-modifier': 'Function modifier',
};

export function Balloon({ letters, loop, location, kind, size = 180 }: { letters: string; loop: string; location: Location; kind: Kind; size?: number }) {
  const c = 60;
  const r = 34;
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={`Instrument symbol: ${KIND_TEXT[kind]}, ${LOCATION_TEXT[location]}`}>
      {kind === 'shared-display' && <rect x={c - r} y={c - r} width={2 * r} height={2 * r} fill="none" stroke={brand.navy} strokeWidth={2} />}
      {kind === 'plc' && (
        <>
          <rect x={c - r} y={c - r} width={2 * r} height={2 * r} fill="none" stroke={brand.navy} strokeWidth={2} />
          <polygon points={`${c},${c - r} ${c + r},${c} ${c},${c + r} ${c - r},${c}`} fill="none" stroke={brand.navy} strokeWidth={2} />
        </>
      )}
      {kind === 'computer' ? (
        <polygon
          points={[0, 1, 2, 3, 4, 5].map((i) => `${c + r * Math.cos((Math.PI / 3) * i)},${c + r * Math.sin((Math.PI / 3) * i)}`).join(' ')}
          fill={brand.white}
          stroke={brand.navy}
          strokeWidth={2}
        />
      ) : kind !== 'plc' ? (
        <circle cx={c} cy={c} r={kind === 'shared-display' ? r - 1 : r} fill={brand.white} stroke={brand.navy} strokeWidth={2} />
      ) : null}
      {location === 'main-panel' && <line x1={c - r} x2={c + r} y1={c} y2={c} stroke={brand.navy} strokeWidth={1.8} />}
      {location === 'aux-panel' && (
        <>
          <line x1={c - r} x2={c + r} y1={c - 2.5} y2={c - 2.5} stroke={brand.navy} strokeWidth={1.5} />
          <line x1={c - r} x2={c + r} y1={c + 2.5} y2={c + 2.5} stroke={brand.navy} strokeWidth={1.5} />
        </>
      )}
      {location === 'behind-panel' && <line x1={c - r} x2={c + r} y1={c} y2={c} stroke={brand.navy} strokeWidth={1.8} strokeDasharray="5 4" />}
      <text x={c} y={c - 9} textAnchor="middle" fontSize={letters.length > 4 ? 11 : 14} fontWeight={700} fill={brand.navy}>
        {letters}
      </text>
      <text x={c} y={c + 19} textAnchor="middle" fontSize={13} fill={brand.navy} fontFamily="IBM Plex Mono, monospace">
        {loop}
      </text>
    </svg>
  );
}

export default function TagDecoderLab() {
  const [tag, setTag] = useState('PDIC-205');
  const [location, setLocation] = useState<Location>('main-panel');
  const [kind, setKind] = useState<Kind>('shared-display');
  const d = decodeTag(tag);

  return (
    <LabFrame number="1.1" title="Tag decoder & instrument symbols" badge="ISA-5.1">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-5 lg:border-r lg:border-b-0">
          <label className="text-sm font-medium text-navy" htmlFor="tag-input">
            Type an instrument tag
          </label>
          <input
            id="tag-input"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            spellCheck={false}
            className="mt-1.5 w-full rounded-lg border border-mist px-4 py-3 font-mono text-2xl tracking-wider text-navy uppercase focus:outline-2 focus:outline-live"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {EXAMPLES.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setTag(e)}
                className="rounded bg-cloud px-2 py-1 font-mono text-xs text-navy-soft hover:bg-live/20 focus-visible:outline-2 focus-visible:outline-live"
              >
                {e}
              </button>
            ))}
          </div>

          {d.ok ? (
            <>
              <div className="mt-6 flex flex-wrap gap-2">
                {d.parts.map((p, i) => (
                  <div key={i} className="flex w-32 flex-col overflow-hidden rounded-lg ring-1 ring-mist">
                    <span className={`py-2 text-center font-mono text-2xl font-semibold ${roleStyle[p.role]}`}>{p.letter}</span>
                    <span className="px-2 pt-1.5 text-[11px] uppercase tracking-wide text-steel">{roleName[p.role]}</span>
                    <span className="px-2 pb-2 text-sm leading-snug text-navy">{p.meaning}</span>
                  </div>
                ))}
                <div className="flex w-32 flex-col overflow-hidden rounded-lg ring-1 ring-mist">
                  <span className="bg-cloud py-2 text-center font-mono text-2xl font-semibold text-navy">{d.loop}{d.suffix}</span>
                  <span className="px-2 pt-1.5 text-[11px] uppercase tracking-wide text-steel">Loop number</span>
                  <span className="px-2 pb-2 text-sm leading-snug text-navy">All instruments in one loop share it</span>
                </div>
              </div>
              <div className="mt-5">
                <Insight tone="live" title={d.sentence}>
                  First letter = <b>what</b> is measured. Following letters = <b>what the device does</b> with it. The number ties every device
                  in the same loop together (FE-101 → FT-101 → FIC-101 → FV-101).
                </Insight>
              </div>
            </>
          ) : (
            <div className="mt-5">
              <Insight tone="warn" title="Can't decode that yet">
                {d.error}
              </Insight>
            </div>
          )}
        </div>

        <div className="flex flex-col items-center gap-4 p-5">
          <LabLabel>How it appears on the P&amp;ID</LabLabel>
          <Balloon letters={d.ok ? d.letters : '?'} loop={d.ok ? d.loop + d.suffix : ''} location={location} kind={kind} />
          <div className="w-full">
            <Segmented
              label="Where is it?"
              value={location}
              onChange={setLocation}
              columns={2}
              options={[
                { value: 'field', label: 'Field' },
                { value: 'main-panel', label: 'Control room' },
                { value: 'aux-panel', label: 'Local panel' },
                { value: 'behind-panel', label: 'In cabinet' },
              ]}
            />
            <p className="mt-1.5 text-xs text-steel">{LOCATION_TEXT[location]}</p>
          </div>
          <div className="w-full">
            <Segmented
              label="What kind of device?"
              value={kind}
              onChange={setKind}
              columns={2}
              options={[
                { value: 'discrete', label: 'Discrete' },
                { value: 'shared-display', label: 'DCS' },
                { value: 'computer', label: 'Computer' },
                { value: 'plc', label: 'PLC' },
              ]}
            />
            <p className="mt-1.5 text-xs text-steel">{KIND_TEXT[kind]}</p>
          </div>
        </div>
      </div>
    </LabFrame>
  );
}

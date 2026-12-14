import { useMemo, useState } from 'react';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Insight, LabButton, LabFrame, LabLabel } from './LabFrame';
import { UNIT_CODES, buildCmd1Response, buildRequest, bytesToFloat, checksum, hex, verify, type FrameField } from '@/engine/hart/hart';

const COLORS = ['bg-cloud', 'bg-navy text-white', 'bg-navy-soft text-white', 'bg-live/30', 'bg-mist', 'bg-warn/30', 'bg-warn/20', 'bg-ok/25', 'bg-live/50', 'bg-fault/20'];

export default function HartFrameLab() {
  const [dir, setDir] = useState<'req' | 'resp'>('resp');
  const [addr, setAddr] = useState(0);
  const [pv, setPv] = useState(6.25);
  const [unit, setUnit] = useState('7');
  const [corrupt, setCorrupt] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);

  const fields: FrameField[] = useMemo(() => {
    const f = dir === 'req' ? buildRequest(addr, 1) : buildCmd1Response(addr, Number(unit), pv);
    if (!corrupt) return f;
    // flip one bit in the last data byte before the checksum (simulates noise)
    return f.map((x, i) => (i === f.length - 2 ? { ...x, bytes: x.bytes.map((b, k) => (k === x.bytes.length - 1 ? b ^ 0x04 : b)) } : x));
  }, [dir, addr, pv, unit, corrupt]);

  const ok = verify(fields);
  const body = fields.filter((f) => f.name !== 'Preamble' && f.name !== 'Checksum').flatMap((f) => f.bytes);
  const pvField = fields.find((f) => f.name === 'PV (float)');
  const decoded = pvField ? bytesToFloat(pvField.bytes) : null;
  const sel = selected !== null ? fields[selected] : null;

  return (
    <LabFrame number="7.2" title="Inside a HART frame: command 1" badge="Read primary variable">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-5 lg:border-r lg:border-b-0">
          <LabLabel>{dir === 'req' ? 'Master (DCS / handheld) → device' : 'Device → master'} · click any field</LabLabel>
          <div className="flex flex-wrap gap-1.5">
            {fields.map((f, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setSelected(i)}
                className={`flex flex-col rounded-lg px-2 py-1.5 text-left ring-2 focus-visible:outline-2 focus-visible:outline-live ${COLORS[i % COLORS.length]} ${selected === i ? 'ring-live' : 'ring-transparent'}`}
              >
                <span className="font-mono text-sm tracking-wider">{f.bytes.map(hex).join(' ')}</span>
                <span className="text-[10px] uppercase tracking-wide opacity-75">{f.name}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 min-h-[60px] rounded-xl bg-cloud p-4 text-sm text-navy">
            {sel ? (
              <>
                <b>{sel.name}</b> ({sel.bytes.length} byte{sel.bytes.length > 1 ? 's' : ''}): {sel.note}
              </>
            ) : (
              'Select a field to see what it means.'
            )}
          </div>
          <div className="mt-4">
            <LabLabel>Checksum check</LabLabel>
            <p className="font-mono text-sm text-navy-soft break-all">
              {body.map(hex).join(' ⊕ ')} = <b className={ok ? 'text-ok' : 'text-fault'}>{hex(checksum(body))}</b>
              {'  '}(frame says {hex(fields[fields.length - 1].bytes[0])})
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Segmented label="Direction" value={dir} onChange={setDir} options={[{ value: 'req', label: 'Request' }, { value: 'resp', label: 'Response' }]} />
          <Slider label="Polling address" value={addr} min={0} max={15} step={1} decimals={0} onChange={setAddr} hint="0 for a normal 4–20 mA loop" />
          {dir === 'resp' && (
            <>
              <Slider label="Primary variable" value={pv} min={-10} max={250} step={0.25} unit={UNIT_CODES[Number(unit)]} onChange={setPv} />
              <Segmented label="Units" value={unit} onChange={setUnit} columns={3} options={['7', '8', '12', '6', '32', '57'].map((u) => ({ value: u, label: UNIT_CODES[Number(u)] }))} />
            </>
          )}
          <LabButton variant={corrupt ? 'primary' : 'secondary'} onClick={() => setCorrupt((c) => !c)}>
            {corrupt ? 'Remove noise' : 'Add noise (flip a bit)'}
          </LabButton>
        </div>
      </div>
      <div className="px-5 py-4">
        {ok ? (
          <Insight tone="ok" title={`Frame valid ✓${decoded !== null ? `  PV = ${decoded.toPrecision(6)} ${UNIT_CODES[Number(unit)]}` : ''}`}>
            The receiver XORs every byte from the delimiter to the last data byte. If the result equals the checksum, the frame is accepted. The
            PV is sent as a 4-byte IEEE-754 floating-point number, so the digital value is exact, with no 4–20 mA conversion error.
          </Insight>
        ) : (
          <Insight tone="fault" title="Checksum mismatch: frame rejected ✗">
            One bit flipped by noise, and the XOR no longer matches. The master discards the reply and retries. Parity bits on every byte catch
            most single-bit errors too. Persistent communication errors point to wiring, a missing 250 Ω resistor, or noise on the loop.
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

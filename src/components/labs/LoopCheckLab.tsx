import { useState } from 'react';
import { Readout } from '@/components/ui/Readout';
import { Insight, LabButton, LabFrame, LabLabel } from './LabFrame';

const POINTS = [4, 8, 12, 16, 20];
const TX = { lrv: 0, urv: 10, unit: 'bar' };

export default function LoopCheckLab() {
  const [dcsUrv, setDcsUrv] = useState(16); // deliberately wrong at start
  const [fixed, setFixed] = useState<number | null>(null);
  const [results, setResults] = useState<Record<number, { expected: number; dcs: number }>>({});
  const dcsValue = (ma: number) => ((ma - 4) / 16) * (dcsUrv - TX.lrv) + TX.lrv;
  const expected = (ma: number) => ((ma - 4) / 16) * (TX.urv - TX.lrv) + TX.lrv;
  const allDone = POINTS.every((p) => results[p]);
  const allPass = allDone && POINTS.every((p) => Math.abs(results[p].dcs - results[p].expected) <= 0.05);

  const record = () => {
    if (fixed === null) return;
    setResults((r) => ({ ...r, [fixed]: { expected: expected(fixed), dcs: dcsValue(fixed) } }));
  };

  return (
    <LabFrame number="7.4" title="Loop check with HART fixed-current mode" badge="PT-501 · transmitter 0–10 bar">
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-5 lg:border-r lg:border-b-0">
          <p className="text-sm text-navy-soft">
            In the field, you use the communicator (or PACTware) to put the transmitter in <b>loop test</b> mode (HART command 40) and force fixed
            currents. Your colleague in the control room reads the DCS. Check all five points.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {POINTS.map((p) => (
              <LabButton key={p} variant={fixed === p ? 'primary' : 'secondary'} onClick={() => setFixed(p)}>
                Force {p} mA
              </LabButton>
            ))}
            <LabButton variant="secondary" onClick={() => setFixed(null)}>
              Exit loop test
            </LabButton>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-4 rounded-xl bg-cloud p-4">
            <Readout label="Transmitter output" value={fixed === null ? 'normal' : fixed.toFixed(2)} unit={fixed === null ? undefined : 'mA'} mono={fixed !== null} />
            <Readout label="Expected" value={fixed === null ? '–' : expected(fixed).toFixed(2)} unit={TX.unit} />
            <Readout label="DCS shows" value={fixed === null ? '–' : dcsValue(fixed).toFixed(2)} unit={TX.unit} tone="live" big />
          </div>
          <div className="mt-3">
            <LabButton onClick={record} disabled={fixed === null}>
              Record this point
            </LabButton>
          </div>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-steel">
                <th className="py-1 font-medium">Forced</th>
                <th className="font-medium">Expected</th>
                <th className="font-medium">DCS</th>
                <th className="font-medium">Result</th>
              </tr>
            </thead>
            <tbody className="tabular font-mono">
              {POINTS.map((p) => {
                const r = results[p];
                const pass = r && Math.abs(r.dcs - r.expected) <= 0.05;
                return (
                  <tr key={p} className="border-t border-cloud">
                    <td className="py-1.5">{p} mA</td>
                    <td>{r ? r.expected.toFixed(2) : '–'}</td>
                    <td>{r ? r.dcs.toFixed(2) : '–'}</td>
                    <td className="font-sans font-semibold">{r ? pass ? <span className="text-ok">Pass</span> : <span className="text-fault">Fail</span> : ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-4 p-5">
          <LabLabel>DCS analog input configuration</LabLabel>
          <p className="text-sm text-navy-soft">
            Range: {TX.lrv} to <b className="font-mono">{dcsUrv}</b> {TX.unit}
          </p>
          <div className="flex flex-wrap gap-2">
            {[10, 16].map((u) => (
              <LabButton key={u} variant={dcsUrv === u ? 'primary' : 'secondary'} onClick={() => { setDcsUrv(u); setResults({}); }}>
                Set URV = {u}
              </LabButton>
            ))}
          </div>
          <p className="text-xs text-steel">Changing the DCS configuration clears the results, so the check must be repeated.</p>
        </div>
      </div>
      <div className="px-5 py-4">
        {allDone && !allPass ? (
          <Insight tone="fault" title="Mismatch: the DCS range doesn't match the transmitter">
            At 4 mA both agree (0 bar), but at 20 mA the DCS shows {dcsValue(20).toFixed(1)} bar instead of {TX.urv}. The error grows with the
            signal, which is the signature of a <b>range (span) mismatch</b>, not a transmitter fault. Fix the DCS URV, and repeat the check.
          </Insight>
        ) : allPass ? (
          <Insight tone="ok" title="Loop check passed ✓">
            Wiring, DCS channel and range are all confirmed. <b>Exit loop test mode</b> before leaving, or the transmitter keeps sending a fixed
            current and the operator sees a frozen value. Many plants require this to be signed off on the loop-check sheet.
          </Insight>
        ) : (
          <Insight tone="live" title="Force each current and record what the DCS shows">
            A loop check proves the whole signal path, from transmitter to the DCS display, without needing process pressure.
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

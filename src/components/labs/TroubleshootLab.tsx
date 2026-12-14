import { useState } from 'react';
import { Insight, LabButton, LabFrame, LabLabel } from './LabFrame';

interface Check {
  id: string;
  label: string;
}

const CHECKS: Check[] = [
  { id: 'dcs', label: 'Check DCS faceplate & alarms' },
  { id: 'ma', label: 'Measure loop current at transmitter (clamp meter)' },
  { id: 'volts', label: 'Measure voltage at transmitter terminals' },
  { id: 'cab', label: 'Check fuse / terminals in marshalling cabinet' },
  { id: 'hart', label: 'Connect HART: read PV, status, configuration' },
  { id: 'dcscfg', label: 'Check DCS input configuration (range, sqrt)' },
  { id: 'process', label: 'Check impulse lines, manifold, legs' },
  { id: 'ref', label: 'Compare with local gauge / reference' },
];

interface Scenario {
  title: string;
  symptom: string;
  results: Record<string, string>;
  options: string[];
  answer: number;
  explain: string;
}

const SCENARIOS: Scenario[] = [
  {
    title: 'PT-210 shows BAD',
    symptom: 'The operator reports PT-210 (0–16 bar) shows "BAD PV" on the DCS. The pump is running normally.',
    results: {
      dcs: 'Faceplate: BAD, input < 3.6 mA. Alarm "PT-210 IO fault" since 02:14.',
      ma: '0.00 mA on the clamp meter.',
      volts: '0.0 V across the transmitter terminals.',
      cab: 'Fuse F-12 for this channel is blown. 24 V present on the supply side of the fuse.',
      hart: 'No communication (device has no power).',
      dcscfg: 'Range 0–16 bar, linear. Correct.',
      process: 'Manifold in service, no leaks.',
      ref: 'Local gauge reads 9.2 bar, normal.',
    },
    options: ['Transmitter sensor failure', 'Open loop: blown fuse', 'DCS card failure', 'Impulse line blocked'],
    answer: 1,
    explain: 'No voltage at the transmitter, but 24 V before the fuse: the fuse is open. Before replacing it, find out WHY it blew (water in the junction box, damaged cable, short).',
  },
  {
    title: 'FT-305 reads low at mid-range',
    symptom: 'FT-305 (orifice, 0–200 m³/h) agrees with the plant balance at zero and at full flow, but reads clearly low in between.',
    results: {
      dcs: 'Shows 50 m³/h. Downstream meter shows about 100 m³/h.',
      ma: '8.00 mA (25 % of output).',
      volts: '17.5 V. OK.',
      cab: 'Terminals tight, fuse OK.',
      hart: 'PV = 62.5 mbar DP (25 % of 0–250 mbar). Transfer function: LINEAR.',
      dcscfg: 'Range 0–200 m³/h. Input characterisation: LINEAR.',
      process: 'Manifold correct, equalizers closed.',
      ref: 'n/a',
    },
    options: ['Orifice plate installed backwards', 'Square-root extraction missing', 'Square root applied twice', 'Wrong DP range'],
    answer: 1,
    explain: '25 % of DP range means √0.25 = 50 % flow = 100 m³/h. Both the transmitter and the DCS are linear, so nobody takes the square root. Set ONE of them to square root.',
  },
  {
    title: 'LT-410 reads 100 % after maintenance',
    symptom: 'After a shutdown, LT-410 (steam drum, wet-leg DP) reads over 100 %. The gauge glass shows about 50 %.',
    results: {
      dcs: 'Shows 103 %, high-level alarm active.',
      ma: '20.4 mA.',
      volts: '18 V. OK.',
      hart: 'PV = +20 mbar. Range −600 to −100 mbar. Status OK.',
      dcscfg: 'Range 0–100 %, linear. Correct.',
      process: 'The LO (wet) leg was drained during maintenance and has not been refilled.',
      cab: 'OK.',
      ref: 'Gauge glass: about 50 %.',
    },
    options: ['Transmitter zero drift', 'Wet leg drained', 'Density changed', 'Wrong range in DCS'],
    answer: 1,
    explain: 'Without the liquid column on the LO side, the DP jumps positive, far above the URV (−100 mbar). Refill the wet leg (or wait for it to condense full) and then check the zero.',
  },
  {
    title: 'TT-120 reads 21.5 mA',
    symptom: 'Furnace outlet TT-120 (type K, 0–1000 °C) jumped to over-range and tripped a high-temperature alarm. Other temperatures are normal.',
    results: {
      dcs: 'Reading 21.5 mA, BAD (above 21 mA).',
      ma: '21.5 mA.',
      volts: '16 V. OK.',
      hart: 'Device status: "Sensor open circuit". Failure mode configured: UPSCALE.',
      dcscfg: 'Correct.',
      process: 'n/a',
      cab: 'OK.',
      ref: 'Neighbouring thermocouple TT-121 reads 640 °C, normal.',
    },
    options: ['Real overheat', 'Thermocouple burnout (open)', 'Loop resistance too high', 'CJC failure'],
    answer: 1,
    explain: 'The transmitter detected an open thermocouple and drove its output upscale (NAMUR ≥ 21 mA), as configured. Replace the thermocouple element. The thermowell can stay in place.',
  },
  {
    title: 'PT-115 always 0.3 bar high',
    symptom: 'PT-115 (water line, 0–10 bar) reads 0.3 bar higher than the local test gauge at every pressure.',
    results: {
      dcs: 'Reads 6.3 bar.',
      ma: '14.08 mA, consistent with 6.3 bar.',
      volts: 'OK.',
      hart: 'PV 6.3 bar. Status OK. Last calibration 4 years ago.',
      dcscfg: 'Range matches transmitter.',
      process: 'Transmitter mounted 3 m BELOW the tapping point; impulse line full of water.',
      cab: 'OK.',
      ref: 'Local gauge at the tapping point: 6.0 bar.',
    },
    options: ['Sensor drift', 'Liquid column in impulse line (head effect)', 'Square-root error', 'Wrong units'],
    answer: 1,
    explain: '3 m of water ≈ 0.29 bar. The transmitter correctly measures the pressure at ITS height. Correct with a zero adjustment (or configure the offset), and document it on the datasheet.',
  },
];

export default function TroubleshootLab() {
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState<string[]>([]);
  const [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState({ solved: 0, checks: 0 });
  const s = SCENARIOS[idx % SCENARIOS.length];

  const next = () => {
    setIdx((i) => i + 1);
    setDone([]);
    setPick(null);
  };
  const choose = (i: number) => {
    if (pick !== null) return;
    setPick(i);
    setScore((sc) => ({ solved: sc.solved + (i === s.answer ? 1 : 0), checks: sc.checks + done.length }));
  };

  return (
    <LabFrame number="7.3" title="Troubleshooting a loop" badge={`case ${(idx % SCENARIOS.length) + 1} of ${SCENARIOS.length}`}>
      <div className="grid gap-0 lg:grid-cols-[1fr_320px]">
        <div className="border-b border-cloud p-5 lg:border-r lg:border-b-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-fault">Work request</p>
          <h4 className="mt-1 text-lg font-semibold text-navy">{s.title}</h4>
          <p className="mt-1 text-navy-soft">{s.symptom}</p>
          <div className="mt-4 space-y-2">
            {done.length === 0 && <p className="text-sm text-steel">Choose checks on the right. Good technicians find the fault with few, well-chosen checks.</p>}
            {done.map((id) => (
              <div key={id} className="rounded-lg bg-cloud px-3 py-2 text-sm">
                <span className="font-semibold text-navy">{CHECKS.find((c) => c.id === id)!.label}: </span>
                <span className="text-navy-soft">{s.results[id]}</span>
              </div>
            ))}
          </div>
          <div className="mt-5">
            <LabLabel>Your diagnosis</LabLabel>
            <div className="grid gap-2 sm:grid-cols-2">
              {s.options.map((o, i) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => choose(i)}
                  disabled={pick !== null}
                  className={[
                    'rounded-lg px-3 py-2 text-left text-sm ring-1 focus-visible:outline-2 focus-visible:outline-live',
                    pick === null ? 'bg-white ring-mist hover:ring-live' : i === s.answer ? 'bg-ok/15 ring-ok' : i === pick ? 'bg-fault/10 ring-fault' : 'bg-white opacity-60 ring-mist',
                  ].join(' ')}
                >
                  {o}
                </button>
              ))}
            </div>
            {pick !== null && (
              <div className="mt-3 flex flex-col gap-3">
                <Insight tone={pick === s.answer ? 'ok' : 'fault'} title={pick === s.answer ? `Correct, with ${done.length} check${done.length === 1 ? '' : 's'} ✓` : `Not quite. It's: ${s.options[s.answer]}`}>
                  {s.explain}
                </Insight>
                <LabButton onClick={next}>Next case →</LabButton>
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-2 p-5">
          <LabLabel>
            Checks · solved {score.solved} · total checks used {score.checks}
          </LabLabel>
          {CHECKS.map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={done.includes(c.id) || pick !== null}
              onClick={() => setDone((d) => [...d, c.id])}
              className="rounded-lg bg-cloud px-3 py-2 text-left text-sm text-navy ring-1 ring-mist hover:bg-white disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-live"
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </LabFrame>
  );
}

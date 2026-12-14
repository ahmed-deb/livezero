import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { Insight, LabFrame } from './LabFrame';
import { FILL_FLUIDS, columnMbar, fillDensity, twoSealDpMbar } from '@/engine/pressure/seal';

type Mode = 'single' | 'double';
const SEAL_SPACING = 5; // m, two-seal tank
const PROCESS_RHO = 1000;

export default function SealLab() {
  const [mode, setMode] = useState<Mode>('single');
  const [fillIdx, setFillIdx] = useState('0');
  const [h, setH] = useState(3); // single: seal above transmitter (m)
  const [txBelow, setTxBelow] = useState(1); // double: tx below HI seal
  const [ambient, setAmbient] = useState(20);
  const [level, setLevel] = useState(2.5);
  const fill = FILL_FLUIDS[Number(fillIdx)];
  const rho = fillDensity(fill, ambient);

  /* single seal */
  const headNow = columnMbar(rho, h);
  const head20 = columnMbar(fill.rho20, h); // compensated at commissioning
  const singleErr = headNow - head20;

  /* double seal */
  const base = { processRho: PROCESS_RHO, fill, sealSpacingM: SEAL_SPACING, txBelowHiSealM: txBelow };
  const dp = twoSealDpMbar({ ...base, levelAboveHiTapM: level, ambientC: ambient });
  const dpCal = (lv: number) => twoSealDpMbar({ ...base, levelAboveHiTapM: lv, ambientC: 20 });
  const indicated = ((dp - dpCal(0)) / (dpCal(SEAL_SPACING) - dpCal(0))) * SEAL_SPACING;
  const levelErrMm = (indicated - level) * 1000;

  /* drawing */
  const scale = 26; // px per metre
  const txY = mode === 'single' ? 150 + h * scale : 250 + txBelow * scale * 0.6;
  const tankTop = 40;
  const tankBottom = tankTop + SEAL_SPACING * scale + 20;

  return (
    <LabFrame number="2.5" title="Diaphragm seals: the hidden liquid column" badge={mode === 'single' ? 'PT with remote seal' : 'LT with two remote seals'}>
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
          <svg viewBox="0 0 520 330" className="w-full" role="img" aria-label="Seal and capillary arrangement">
            {mode === 'single' ? (
              <g>
                <rect x={40} y={140} width={260} height={22} fill="#5DADE2" stroke={brand.navy} strokeWidth={2} />
                <text x={50} y={132} fontSize={11.5} fontWeight={600} fill={brand.navy}>Process pipe (corrosive, hot or viscous)</text>
                <rect x={150} y={162} width={40} height={10} fill={brand.mist} stroke={brand.navy} />
                <text x={200} y={176} fontSize={10.5} fill={brand.navySoft}>seal</text>
                <path d={`M170 172 V${172 + 20} H360 V${txY}`} fill="none" stroke={brand.warn} strokeWidth={3} />
                <rect x={340} y={txY} width={44} height={40} rx={6} fill={brand.navySoft} />
                <text x={362} y={txY + 25} textAnchor="middle" fontSize={10} fill={brand.white}>PT</text>
                <line x1={420} x2={420} y1={172} y2={txY} stroke={brand.steel} markerEnd="url(#arr)" />
                <text x={428} y={(172 + txY) / 2} fontSize={11} fill={brand.steel} fontFamily="IBM Plex Mono, monospace">
                  {h >= 0 ? `${h.toFixed(1)} m` : ''}
                </text>
                <text x={250} y={315} textAnchor="middle" fontSize={11} fill={brand.warn}>orange = capillary filled with {fill.name.toLowerCase()}</text>
              </g>
            ) : (
              <g>
                <rect x={60} y={tankTop} width={150} height={tankBottom - tankTop} rx={10} fill={brand.white} stroke={brand.navy} strokeWidth={3} />
                <rect
                  x={63}
                  y={tankBottom - 10 - level * scale}
                  width={144}
                  height={level * scale + 7}
                  fill="#5DADE2"
                />
                {/* seals */}
                <rect x={210} y={tankBottom - 15} width={10} height={14} fill={brand.mist} stroke={brand.navy} />
                <rect x={210} y={tankBottom - 15 - SEAL_SPACING * scale} width={10} height={14} fill={brand.mist} stroke={brand.navy} />
                <text x={226} y={tankBottom - 2} fontSize={10.5} fill={brand.navySoft}>HI seal</text>
                <text x={226} y={tankBottom - 2 - SEAL_SPACING * scale} fontSize={10.5} fill={brand.navySoft}>LO seal</text>
                <path d={`M220 ${tankBottom - 8} H330 V${txY + 12} H360`} fill="none" stroke={brand.warn} strokeWidth={3} />
                <path d={`M220 ${tankBottom - 8 - SEAL_SPACING * scale} H300 V${txY + 30} H360`} fill="none" stroke={brand.warn} strokeWidth={3} />
                <rect x={360} y={txY} width={50} height={44} rx={6} fill={brand.navySoft} />
                <text x={385} y={txY + 26} textAnchor="middle" fontSize={10} fill={brand.white}>LT</text>
                <text x={372} y={txY - 6} fontSize={10.5} fill={brand.steel}>H / L</text>
                <text x={135} y={tankTop - 8} textAnchor="middle" fontSize={11.5} fontWeight={600} fill={brand.navy}>Closed tank</text>
                <text x={450} y={tankBottom - 8 - (SEAL_SPACING * scale) / 2} fontSize={11} fill={brand.steel}>
                  seals {SEAL_SPACING} m apart
                </text>
              </g>
            )}
          </svg>
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Segmented
            label="Arrangement"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'single', label: 'Single seal' },
              { value: 'double', label: 'Two seals (DP level)' },
            ]}
          />
          <label className="flex flex-col gap-1.5 text-sm font-medium text-navy">
            Fill fluid
            <select
              value={fillIdx}
              onChange={(e) => setFillIdx(e.target.value)}
              className="rounded-lg border border-mist bg-white px-3 py-2 font-normal focus:outline-2 focus:outline-live"
            >
              {FILL_FLUIDS.map((f, i) => (
                <option key={f.name} value={i}>
                  {f.name}: {f.rho20} kg/m³
                </option>
              ))}
            </select>
          </label>
          {mode === 'single' ? (
            <Slider label="Seal height above transmitter" value={h} min={0} max={6} step={0.1} decimals={1} unit="m" onChange={setH} />
          ) : (
            <>
              <Slider label="Actual level above HI seal" value={level} min={0} max={SEAL_SPACING} step={0.05} unit="m" onChange={setLevel} />
              <Slider label="Transmitter below HI seal" value={txBelow} min={0} max={3} step={0.1} decimals={1} unit="m" onChange={setTxBelow} />
            </>
          )}
          <Slider label="Ambient temperature (capillaries)" value={ambient} min={-10} max={60} step={1} decimals={0} unit="°C" onChange={setAmbient} hint="Calibrated (zero-compensated) at 20 °C" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Fill density now" value={rho.toFixed(0)} unit="kg/m³" />
        {mode === 'single' ? (
          <>
            <Readout label="Head from capillary" value={headNow.toFixed(1)} unit="mbar" tone="warn" big />
            <Readout label="Head at 20 °C (zeroed out)" value={head20.toFixed(1)} unit="mbar" />
            <Readout label="Remaining error" value={singleErr.toFixed(2)} unit="mbar" tone={Math.abs(singleErr) > 1 ? 'fault' : 'ok'} />
          </>
        ) : (
          <>
            <Readout label="DP at transmitter" value={dp.toFixed(1)} unit="mbar" />
            <Readout label="Indicated level" value={indicated.toFixed(3)} unit="m" tone="live" big />
            <Readout label="Level error" value={levelErrMm.toFixed(0)} unit="mm" tone={Math.abs(levelErrMm) > 10 ? 'fault' : 'ok'} />
          </>
        )}
      </div>
      <div className="px-5 pb-5">
        {mode === 'single' ? (
          <Insight tone={Math.abs(singleErr) > 1 ? 'warn' : 'live'} title={`The capillary adds ${headNow.toFixed(0)} mbar to every reading`}>
            The filled capillary is a liquid column: ρ<sub>fill</sub>·g·h. At commissioning this offset is removed with a zero trim. But the fill
            density changes with temperature, so on a hot afternoon the offset changes too. Change the ambient temperature: the error grows
            with the <b>height difference</b> and with the <b>temperature swing</b>.
          </Insight>
        ) : (
          <Insight tone={Math.abs(levelErrMm) > 10 ? 'warn' : 'live'} title="Moving the transmitter changes nothing. Temperature does">
            With two seals, the transmitter sees the fill column between the seals (−ρ<sub>fill</sub>·g·{SEAL_SPACING} m), wherever it is
            mounted. Move it up and down: the DP doesn't change. But a 40 °C swing changes the fill density, and therefore the whole
            {' '}{SEAL_SPACING} m column. That shows up as a level error, even with perfect calibration.
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

import { useState } from 'react';
import { brand } from '@/components/brand/tokens';
import { Slider } from '@/components/ui/Slider';
import { Segmented } from '@/components/ui/Segmented';
import { Readout } from '@/components/ui/Readout';
import { Insight, LabFrame } from './LabFrame';
import { calibrationRange, dpAtLevel, indicatedPercent, type LegType, type TankSetup } from '@/engine/level/hydrostatic';

const SPAN = 5;
const TAP_SPACING = 6;

export default function HydrostaticLab() {
  const [leg, setLeg] = useState<LegType>('open');
  const [level, setLevel] = useState(2.5);
  const [rhoActual, setRhoActual] = useState(1000);
  const [txBelow, setTxBelow] = useState(0.5);
  const [vapour, setVapour] = useState(1500);

  const setup: TankSetup = { legType: leg, rho: 1000, zeroAboveTap: 0, span: SPAN, txBelowTap: txBelow, tapSpacing: TAP_SPACING, legRho: 1000, vapourMbar: leg === 'open' ? 0 : vapour };
  const { lrv, urv } = calibrationRange(setup);
  const dp = dpAtLevel(setup, level, rhoActual);
  const pct = indicatedPercent(setup, dp);
  const shown = (pct / 100) * SPAN;
  const ma = 4 + 0.16 * Math.min(Math.max(pct, -1.25), 103);

  const s = 34; // px per metre
  const bottom = 280;
  const tankTop = bottom - TAP_SPACING * s - 10;
  const txY = bottom + txBelow * s;

  return (
    <LabFrame number="5.1" title="Hydrostatic (DP) level: open tank, dry leg, wet leg" badge={`LT-501 · 0–${SPAN} m · calibrated for ρ = 1000`}>
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div className="border-b border-cloud p-3 lg:border-r lg:border-b-0">
          <svg viewBox="0 0 560 400" className="w-full" role="img" aria-label="Tank with DP level transmitter">
            <rect x={80} y={tankTop} width={180} height={bottom - tankTop + 10} rx={leg === 'open' ? 0 : 14} fill={brand.white} stroke={brand.navy} strokeWidth={3} />
            {leg === 'open' && <rect x={81} y={tankTop - 3} width={178} height={6} fill={brand.white} />}
            <rect x={83} y={bottom - level * s} width={174} height={level * s + 7} fill={rhoActual > 1000 ? '#2874A6' : rhoActual < 1000 ? '#85C1E9' : '#5DADE2'} />
            {[0, SPAN].map((m) => (
              <g key={m}>
                <line x1={68} x2={80} y1={bottom - m * s} y2={bottom - m * s} stroke={brand.steel} />
                <text x={64} y={bottom - m * s + 4} textAnchor="end" fontSize={10.5} fill={brand.steel}>
                  {m === 0 ? '0 %' : '100 %'}
                </text>
              </g>
            ))}
            {leg !== 'open' && (
              <text x={170} y={tankTop + 22} textAnchor="middle" fontSize={11} fill={brand.navySoft}>
                vapour {vapour} mbar(g)
              </text>
            )}
            {/* HI leg */}
            <path d={`M260 ${bottom} H330 V${txY + 12} H360`} fill="none" stroke={brand.navy} strokeWidth={6} />
            <path d={`M260 ${bottom} H330 V${txY + 12} H360`} fill="none" stroke="#5DADE2" strokeWidth={3} />
            {/* LO leg */}
            {leg !== 'open' ? (
              <>
                <path d={`M260 ${tankTop + 8} H400 V${txY + 34} H384`} fill="none" stroke={brand.navy} strokeWidth={6} />
                <path d={`M260 ${tankTop + 8} H400 V${txY + 34} H384`} fill="none" stroke={leg === 'wet' ? '#5DADE2' : '#F4F6F7'} strokeWidth={3} />
                <text x={408} y={(tankTop + txY) / 2} fontSize={11} fill={brand.navySoft}>
                  {leg === 'wet' ? 'wet leg (filled)' : 'dry leg (gas)'}
                </text>
              </>
            ) : (
              <text x={392} y={txY + 40} fontSize={11} fill={brand.navySoft}>
                LO vented to air
              </text>
            )}
            <rect x={360} y={txY} width={26} height={46} rx={4} fill={brand.navySoft} />
            <text x={373} y={txY - 6} textAnchor="middle" fontSize={10.5} fontWeight={600} fill={brand.navy}>
              LT
            </text>
            <text x={354} y={txY + 16} textAnchor="end" fontSize={10} fill={brand.navySoft}>H</text>
            <text x={354} y={txY + 38} textAnchor="end" fontSize={10} fill={brand.navySoft}>L</text>
            <text x={170} y={bottom - level * s - 8} textAnchor="middle" fontSize={13} fontWeight={600} fill={brand.navy} fontFamily="IBM Plex Mono, monospace">
              {level.toFixed(2)} m
            </text>
          </svg>
        </div>
        <div className="flex flex-col gap-4 p-5">
          <Segmented
            label="Tank / LO side"
            value={leg}
            onChange={setLeg}
            options={[
              { value: 'open', label: 'Open tank' },
              { value: 'dry', label: 'Dry leg' },
              { value: 'wet', label: 'Wet leg' },
            ]}
          />
          <Slider label="Actual level" value={level} min={0} max={SPAN} step={0.01} unit="m" onChange={setLevel} />
          <Slider label="Actual liquid density" value={rhoActual} min={700} max={1300} step={5} decimals={0} unit="kg/m³" onChange={setRhoActual} />
          <Slider label="Transmitter below HI tap" value={txBelow} min={0} max={2} step={0.1} decimals={1} unit="m" onChange={setTxBelow} />
          {leg !== 'open' && <Slider label="Vapour pressure" value={vapour} min={0} max={5000} step={50} decimals={0} unit="mbar(g)" onChange={setVapour} />}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-cloud px-5 py-4 md:grid-cols-4">
        <Readout label="Calibrated range" value={`${lrv.toFixed(0)} … ${urv.toFixed(0)}`} unit="mbar" />
        <Readout label="DP now" value={dp.toFixed(1)} unit="mbar" />
        <Readout label="Indicated level" value={shown.toFixed(2)} unit="m" tone={Math.abs(shown - level) > 0.05 ? 'fault' : 'live'} big />
        <Readout label="Output" value={ma.toFixed(2)} unit="mA" />
      </div>
      <div className="px-5 pb-5">
        {Math.abs(rhoActual - 1000) > 10 ? (
          <Insight tone="fault" title={`Density changed: the level reads ${(shown - level >= 0 ? '+' : '')}${((shown - level) * 1000).toFixed(0)} mm out`}>
            A DP transmitter measures <b>pressure</b>, and level = P/(ρg). It was calibrated for 1000 kg/m³. With {rhoActual} kg/m³, the
            same height gives a different pressure. In tanks where density changes (temperature, product changes), compensate with a density
            measurement, or use radar.
          </Insight>
        ) : leg === 'wet' ? (
          <Insight tone="live" title="Wet leg: elevated zero (negative LRV)">
            The LO leg is full of liquid ({TAP_SPACING} m column), so the LO side is always <b>higher</b> than the HI side, and the DP is negative.
            The range is {lrv.toFixed(0)} to {urv.toFixed(0)} mbar. Used when vapour would condense in the LO line (steam drums, condensers).
            The leg must stay full: if it drains, the level reads very high.
          </Insight>
        ) : txBelow > 0 ? (
          <Insight tone="live" title={`Transmitter ${txBelow.toFixed(1)} m below the tap: suppressed zero`}>
            The impulse line adds {(txBelow * 98.07).toFixed(0)} mbar at all levels, so the LRV is {lrv.toFixed(0)} mbar, not 0. The vapour
            pressure (closed tank) cancels because it acts on both sides.
          </Insight>
        ) : (
          <Insight tone="live" title="Level = DP / (ρ·g)">
            Each metre of water adds about 98 mbar. Try moving the transmitter below the tap, switching to a wet leg, or changing the density.
          </Insight>
        )}
      </div>
    </LabFrame>
  );
}

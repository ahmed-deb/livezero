/**
 * ISA-5.1 instrument identification (tag letters).
 * A tag = functional identification letters + loop number, e.g. PDIC-101.
 *   1st letter      : measured / initiating variable
 *   optional modifier: D (differential), F (ratio), Q (totalize), K (rate), J (scan), S (safety, for PSV/TSV/PSE)
 *   succeeding      : readout / passive / output functions (I, R, T, C, V, A, S, E, G …)
 *   function modifier: H, L, HH, LL, M after A (alarm) or S (switch)
 */

export const FIRST_LETTER: Record<string, string> = {
  A: 'Analysis',
  B: 'Burner, flame',
  C: "User's choice (often conductivity)",
  D: "User's choice (often density)",
  E: 'Voltage',
  F: 'Flow',
  G: "User's choice (often gauging/position)",
  H: 'Hand (manual)',
  I: 'Current',
  J: 'Power',
  K: 'Time, schedule',
  L: 'Level',
  M: "User's choice (often moisture)",
  N: "User's choice",
  O: "User's choice",
  P: 'Pressure',
  Q: 'Quantity',
  R: 'Radiation',
  S: 'Speed, frequency',
  T: 'Temperature',
  U: 'Multivariable',
  V: 'Vibration',
  W: 'Weight, force',
  X: 'Unclassified',
  Y: 'Event, state, presence',
  Z: 'Position, dimension',
};

export const VARIABLE_MODIFIER: Record<string, string> = {
  D: 'Differential',
  F: 'Ratio',
  J: 'Scan',
  K: 'Time rate of change',
  Q: 'Totalize',
  S: 'Safety',
};

export const SUCCEEDING: Record<string, string> = {
  A: 'Alarm',
  B: "User's choice",
  C: 'Controller',
  E: 'Primary element (sensor)',
  G: 'Gauge / glass (local viewing)',
  I: 'Indicator',
  K: 'Control station',
  L: 'Light',
  N: "User's choice",
  O: 'Orifice / restriction',
  P: 'Point (test connection)',
  Q: 'Integrate / totalize',
  R: 'Recorder',
  S: 'Switch',
  T: 'Transmitter',
  U: 'Multifunction',
  V: 'Valve, damper',
  W: 'Well (thermowell)',
  X: 'Unclassified',
  Y: 'Relay, compute, convert (e.g. I/P)',
  Z: 'Driver, actuator',
};

export const FUNCTION_MODIFIER: Record<string, string> = {
  H: 'High',
  L: 'Low',
  M: 'Middle / intermediate',
};

export interface TagPart {
  letter: string;
  role: 'variable' | 'variable-modifier' | 'function' | 'function-modifier';
  meaning: string;
}

export interface DecodedTag {
  ok: boolean;
  error?: string;
  letters: string;
  loop: string;
  suffix: string;
  parts: TagPart[];
  /** Plain-English sentence, e.g. "Differential pressure indicating controller, loop 101". */
  sentence: string;
}

export function decodeTag(raw: string): DecodedTag {
  const tag = raw.trim().toUpperCase().replace(/\s+/g, '');
  const m = /^([A-Z]{1,6})[-_]?(\d{1,6})([A-Z]?)$/.exec(tag);
  const empty = { letters: '', loop: '', suffix: '', parts: [], sentence: '' };
  if (!m) return { ok: false, error: 'Use the form letters + number, e.g. FT-101 or PDIC 205.', ...empty };
  const [, letters, loop, suffix] = m;

  const parts: TagPart[] = [];
  const first = letters[0];
  if (!FIRST_LETTER[first]) return { ok: false, error: `"${first}" is not a valid first letter.`, ...empty };
  parts.push({ letter: first, role: 'variable', meaning: FIRST_LETTER[first] });

  let i = 1;
  const rest = letters.slice(1);
  // Variable modifier
  const second = letters[1];
  if (second && VARIABLE_MODIFIER[second]) {
    const isSafety = second === 'S';
    // S is "safety" only in PSV, TSV, PSE (safety valve / rupture disc); otherwise it is a switch.
    const safetyOk = isSafety && /^S[VE]$/.test(rest);
    // D/F/Q/K/J as modifier only if more letters follow (FQ alone = flow totalizer is fine either way)
    if ((!isSafety && letters.length > 2) || safetyOk) {
      parts.push({ letter: second, role: 'variable-modifier', meaning: VARIABLE_MODIFIER[second] });
      i = 2;
    }
  }

  let lastFunction = '';
  for (; i < letters.length; i++) {
    const c = letters[i];
    if ((lastFunction === 'A' || lastFunction === 'S') && FUNCTION_MODIFIER[c]) {
      parts.push({ letter: c, role: 'function-modifier', meaning: FUNCTION_MODIFIER[c] });
      continue;
    }
    if (!SUCCEEDING[c]) return { ok: false, error: `"${c}" is not a valid function letter here.`, ...empty };
    parts.push({ letter: c, role: 'function', meaning: SUCCEEDING[c] });
    lastFunction = c;
  }

  // Build a readable sentence.
  const varName = parts[0].meaning.split(' (')[0].split(',')[0];
  const mod = parts.find((p) => p.role === 'variable-modifier');
  // "Differential pressure", "Totalize flow" — but "Pressure safety" (PSV)
  const variable = (mod ? (mod.letter === 'S' ? `${varName} ${mod.meaning}` : `${mod.meaning} ${varName}`) : varName).toLowerCase();
  const functions: string[] = [];
  for (let k = 0; k < parts.length; k++) {
    const p = parts[k];
    if (p.role !== 'function') continue;
    const mods: string[] = [];
    let j = k + 1;
    while (parts[j]?.role === 'function-modifier') {
      mods.push(parts[j].meaning.split(' ')[0].toLowerCase());
      j++;
    }
    const modText = mods.length === 2 && mods[0] === mods[1] ? `${mods[0]}-${mods[1]}` : mods.join(' ');
    functions.push(`${modText ? modText + ' ' : ''}${p.meaning.split(' (')[0].split(',')[0].split(' / ')[0].toLowerCase()}`);
  }
  const sentence = `${capitalise(variable)} ${functions.join(', ')}, loop ${loop}${suffix ? suffix : ''}`.replace(/\s+/g, ' ').trim();

  return { ok: true, letters, loop, suffix, parts, sentence };
}

function capitalise(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ------------------------------------------------------------------ */
/* Location of the instrument (balloon style)                          */
/* ------------------------------------------------------------------ */

export type Location = 'field' | 'main-panel' | 'aux-panel' | 'behind-panel';
export type Kind = 'discrete' | 'shared-display' | 'computer' | 'plc';

export const LOCATION_TEXT: Record<Location, string> = {
  field: 'Field mounted: no line through the symbol',
  'main-panel': 'Primary location (control room), accessible to operator: one solid line',
  'aux-panel': 'Auxiliary location (local panel), accessible: two solid lines',
  'behind-panel': 'Not normally accessible (behind panel / in cabinet): dashed line',
};

export const KIND_TEXT: Record<Kind, string> = {
  discrete: 'Discrete instrument: circle',
  'shared-display': 'Shared display / shared control (DCS): circle inside a square',
  computer: 'Computer function: hexagon',
  plc: 'Programmable logic (PLC): diamond inside a square',
};

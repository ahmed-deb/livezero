/**
 * HART (Highway Addressable Remote Transducer) basics.
 *  - Physical layer: Bell 202 FSK, 1200 Hz = "1", 2200 Hz = "0", 1200 bit/s, ±0.5 mA on top of 4–20 mA.
 *  - Each byte: start bit (0), 8 data bits (LSB first), odd parity, stop bit (1).
 *  - Frame: preamble (0xFF ×5–20), delimiter, address, command, byte count, [status ×2 in replies], data, checksum (XOR).
 */

export const MARK_HZ = 1200; // logical 1
export const SPACE_HZ = 2200; // logical 0
export const BAUD = 1200;
export const HART_AMPLITUDE_MA = 0.5;

/** UART bits for one byte: start, 8 data (LSB first), odd parity, stop. */
export function byteToBits(b: number): number[] {
  const data = Array.from({ length: 8 }, (_, i) => (b >> i) & 1);
  const ones = data.reduce((s, x) => s + x, 0);
  const parity = ones % 2 === 0 ? 1 : 0; // odd parity: total number of 1s (data + parity) is odd
  return [0, ...data, parity, 1];
}

/**
 * Loop current samples for a bit stream (phase-continuous FSK).
 * Returns [time s, mA] pairs.
 */
export function fskWaveform(bits: number[], dcMa: number, samplesPerBit = 40): [number, number][] {
  const out: [number, number][] = [];
  let phase = 0;
  const dt = 1 / BAUD / samplesPerBit;
  let t = 0;
  for (const bit of bits) {
    const f = bit ? MARK_HZ : SPACE_HZ;
    for (let i = 0; i < samplesPerBit; i++) {
      out.push([t, dcMa + HART_AMPLITUDE_MA * Math.sin(phase)]);
      phase += 2 * Math.PI * f * dt;
      t += dt;
    }
  }
  return out;
}

/** Average of the HART signal over whole cycles is zero — so the analog value is undisturbed. */
export function averageMa(samples: [number, number][]): number {
  return samples.reduce((s, [, v]) => s + v, 0) / samples.length;
}

/* ------------------------------------------------------------------ */
/* Frames                                                              */
/* ------------------------------------------------------------------ */

export const DELIMITER = {
  shortMasterToSlave: 0x02,
  shortSlaveToMaster: 0x06,
  longMasterToSlave: 0x82,
  longSlaveToMaster: 0x86,
} as const;

/** HART engineering unit codes (common ones). */
export const UNIT_CODES: Record<number, string> = {
  1: 'inH2O',
  4: 'mmH2O',
  6: 'psi',
  7: 'bar',
  8: 'mbar',
  10: 'kg/cm²',
  11: 'Pa',
  12: 'kPa',
  32: '°C',
  33: '°F',
  39: 'mA',
  57: '%',
};

export const COMMANDS: Record<number, string> = {
  0: 'Read unique identifier',
  1: 'Read primary variable',
  2: 'Read loop current and percent of range',
  3: 'Read dynamic variables and loop current',
  6: 'Write polling address',
  15: 'Read device information (range, damping…)',
  35: 'Write range values',
  40: 'Enter/exit fixed current mode (loop test)',
  43: 'Set primary variable zero',
  45: 'Trim loop current zero',
  46: 'Trim loop current gain',
};

export function checksum(bytes: number[]): number {
  return bytes.reduce((x, b) => x ^ b, 0) & 0xff;
}

export function floatToBytes(v: number): number[] {
  const buf = new DataView(new ArrayBuffer(4));
  buf.setFloat32(0, v, false); // big-endian
  return [0, 1, 2, 3].map((i) => buf.getUint8(i));
}

export function bytesToFloat(b: number[]): number {
  const buf = new DataView(new ArrayBuffer(4));
  b.forEach((x, i) => buf.setUint8(i, x));
  return buf.getFloat32(0, false);
}

export interface FrameField {
  name: string;
  bytes: number[];
  note: string;
}

/** Short-frame address byte: bit 7 = primary master, bit 6 = burst, bits 0–3 polling address. */
export function shortAddress(pollAddress: number, primaryMaster = true, burst = false): number {
  return (primaryMaster ? 0x80 : 0) | (burst ? 0x40 : 0) | (pollAddress & 0x0f);
}

/** Request: master asks a device for command `cmd` (short frame). */
export function buildRequest(pollAddress: number, cmd: number, data: number[] = [], preambles = 5): FrameField[] {
  const delim = DELIMITER.shortMasterToSlave;
  const addr = shortAddress(pollAddress);
  const body = [delim, addr, cmd, data.length, ...data];
  return [
    { name: 'Preamble', bytes: Array(preambles).fill(0xff), note: 'Lets the modem lock on to the carrier' },
    { name: 'Delimiter', bytes: [delim], note: 'Short frame, master → device' },
    { name: 'Address', bytes: [addr], note: `Primary master, polling address ${pollAddress}` },
    { name: 'Command', bytes: [cmd], note: COMMANDS[cmd] ?? 'Command' },
    { name: 'Byte count', bytes: [data.length], note: `${data.length} data bytes follow` },
    ...(data.length ? [{ name: 'Data', bytes: data, note: 'Request data' }] : []),
    { name: 'Checksum', bytes: [checksum(body)], note: 'XOR of delimiter … last data byte' },
  ];
}

/** Response to command 1: units code + PV as IEEE-754 float. */
export function buildCmd1Response(pollAddress: number, unitCode: number, pv: number, status: [number, number] = [0, 0]): FrameField[] {
  const delim = DELIMITER.shortSlaveToMaster;
  const addr = shortAddress(pollAddress);
  const data = [unitCode, ...floatToBytes(pv)];
  const count = 2 + data.length;
  const body = [delim, addr, 1, count, ...status, ...data];
  return [
    { name: 'Preamble', bytes: Array(5).fill(0xff), note: 'Lets the modem lock on to the carrier' },
    { name: 'Delimiter', bytes: [delim], note: 'Short frame, device → master' },
    { name: 'Address', bytes: [addr], note: `Reply to primary master, address ${pollAddress}` },
    { name: 'Command', bytes: [1], note: COMMANDS[1] },
    { name: 'Byte count', bytes: [count], note: '2 status + 5 data bytes' },
    { name: 'Response code', bytes: [status[0]], note: status[0] === 0 ? '0 = success' : 'Error/warning code' },
    { name: 'Device status', bytes: [status[1]], note: status[1] === 0 ? 'No device problems' : 'Status bits set (see device manual)' },
    { name: 'Units', bytes: [unitCode], note: `Code ${unitCode} = ${UNIT_CODES[unitCode] ?? '?'}` },
    { name: 'PV (float)', bytes: floatToBytes(pv), note: `IEEE-754 single = ${pv}` },
    { name: 'Checksum', bytes: [checksum(body)], note: 'XOR of delimiter … last data byte' },
  ];
}

/** Verify a frame's checksum. */
export function verify(fields: FrameField[]): boolean {
  const body = fields.filter((f) => f.name !== 'Preamble' && f.name !== 'Checksum').flatMap((f) => f.bytes);
  const cs = fields.find((f) => f.name === 'Checksum')?.bytes[0];
  return checksum(body) === cs;
}

export const hex = (b: number) => b.toString(16).toUpperCase().padStart(2, '0');

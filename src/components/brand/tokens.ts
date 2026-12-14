/**
 * LiveZero brand colours for use inside SVG / canvas drawings.
 * Mirrors the @theme block in src/styles/global.css.
 */
export const brand = {
  navy: '#1A2E40',
  navySoft: '#2C3E50',
  mist: '#BDC3C7',
  steel: '#7F8C8D',
  cloud: '#ECECEC',
  live: '#1ABC9C',
  warn: '#F39C12',
  ok: '#27AE60',
  fault: '#C0392B',
  white: '#FFFFFF',
} as const;

export type BrandColor = keyof typeof brand;

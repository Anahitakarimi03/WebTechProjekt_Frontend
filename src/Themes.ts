// Retro-Journal: Schwarz + Creme, dazu EINE Akzentfarbe pro Jahreszeit
//   Winter: Rot · Frühling: Rosa · Sommer: Orange · Herbst: Senf

export type Season = 'Winter' | 'Frühling' | 'Sommer' | 'Herbst'

export interface MonthTheme {
  name: string
  season: Season
  accent: string // kräftige Akzentfarbe
  accentSoft: string // helle Variante für Hintergründe
}

const ACCENTS: Record<Season, { accent: string; accentSoft: string }> = {
  Winter: { accent: '#a3262a', accentSoft: '#f3dcd8' },
  Frühling: { accent: '#c2557a', accentSoft: '#f7dfe7' },
  Sommer: { accent: '#d2622a', accentSoft: '#fbe3d2' },
  Herbst: { accent: '#a8791c', accentSoft: '#f3e6c4' },
}

const MONTHS: [string, Season][] = [
  ['Januar', 'Winter'],
  ['Februar', 'Winter'],
  ['März', 'Frühling'],
  ['April', 'Frühling'],
  ['Mai', 'Frühling'],
  ['Juni', 'Sommer'],
  ['Juli', 'Sommer'],
  ['August', 'Sommer'],
  ['September', 'Herbst'],
  ['Oktober', 'Herbst'],
  ['November', 'Herbst'],
  ['Dezember', 'Winter'],
]

export const MONTH_THEMES: MonthTheme[] = MONTHS.map(([name, season]) => ({
  name,
  season,
  ...ACCENTS[season],
}))

export function themeFor(monthIndex: number): MonthTheme {
  return MONTH_THEMES[((monthIndex % 12) + 12) % 12] ?? MONTH_THEMES[0]!
}

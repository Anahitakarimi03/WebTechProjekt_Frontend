// Retro-Look: jeder Monat hat seine eigene Farbe.
// Farbe ändern = einfach hier den Wert austauschen.

export type Season = 'Winter' | 'Frühling' | 'Sommer' | 'Herbst'

export interface MonthTheme {
  name: string
  season: Season
  ground: string // Hintergrund der Kalenderseite
}

export const MONTH_THEMES: MonthTheme[] = [
  { name: 'Januar', season: 'Winter', ground: '#8fc1e8' },
  { name: 'Februar', season: 'Winter', ground: '#f7a1bd' },
  { name: 'März', season: 'Frühling', ground: '#a8d5a2' },
  { name: 'April', season: 'Frühling', ground: '#c9a6e0' },
  { name: 'Mai', season: 'Frühling', ground: '#f58fa8' },
  { name: 'Juni', season: 'Sommer', ground: '#f79d5c' },
  { name: 'Juli', season: 'Sommer', ground: '#5fc4c9' },
  { name: 'August', season: 'Sommer', ground: '#ff8a5c' },
  { name: 'September', season: 'Herbst', ground: '#7fb8a4' },
  { name: 'Oktober', season: 'Herbst', ground: '#f26b45' },
  { name: 'November', season: 'Herbst', ground: '#d99abf' },
  { name: 'Dezember', season: 'Winter', ground: '#8fd0c4' },
]

export function themeFor(monthIndex: number): MonthTheme {
  return MONTH_THEMES[((monthIndex % 12) + 12) % 12] ?? MONTH_THEMES[0]!
}

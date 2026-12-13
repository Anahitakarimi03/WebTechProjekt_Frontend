// Alle Aufrufe ans Backend an einer Stelle

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH'

export interface Entry {
  id: number
  name: string
  done: boolean
  dueDate: string | null // "2026-12-13"
  priority: Priority
  time: string | null // "14:00" oder "14:00:00"
  starred: boolean // gehört zu den Top 3
}

export interface DayPlan {
  planDate: string
  mood: string | null
  note: string | null
  habits: string | null // JSON, z. B. {"water":4,"move":1,"read":0}
}

const baseUrl = import.meta.env.VITE_BACKEND_BASE_URL
const jsonHeaders = { 'Content-Type': 'application/json' }

export async function fetchEntries(): Promise<Entry[]> {
  const response = await fetch(`${baseUrl}/`)
  if (!response.ok) throw new Error(`GET / ${response.status}`)
  return response.json()
}

export async function createEntry(data: Omit<Entry, 'id'>): Promise<Entry> {
  const response = await fetch(`${baseUrl}/`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(data),
  })
  return response.json()
}

export async function updateEntry(entry: Entry): Promise<Entry> {
  const response = await fetch(`${baseUrl}/${entry.id}`, {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify(entry),
  })
  return response.json()
}

export async function deleteEntry(id: number): Promise<void> {
  await fetch(`${baseUrl}/${id}`, { method: 'DELETE' })
}

export async function fetchDayPlan(date: string): Promise<DayPlan> {
  const response = await fetch(`${baseUrl}/days/${date}`)
  if (!response.ok) throw new Error(`GET /days ${response.status}`)
  return response.json()
}

export async function saveDayPlan(plan: DayPlan): Promise<DayPlan> {
  const response = await fetch(`${baseUrl}/days/${plan.planDate}`, {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify(plan),
  })
  return response.json()
}

// ---------- Datums-Helfer (immer lokale Zeit, Format JJJJ-MM-TT) ----------

export function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0')
  const d = String(day).padStart(2, '0')
  return `${year}-${m}-${d}`
}

export function todayIso(): string {
  const now = new Date()
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate())
}

export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

export function shiftDays(iso: string, days: number): string {
  const date = parseIso(iso)
  date.setDate(date.getDate() + days)
  return toIsoDate(date.getFullYear(), date.getMonth(), date.getDate())
}

/** Kalenderwoche nach ISO 8601 */
export function isoWeek(iso: string): number {
  const date = parseIso(iso)
  const thursday = new Date(date)
  thursday.setDate(date.getDate() + 3 - ((date.getDay() + 6) % 7))
  const firstThursday = new Date(thursday.getFullYear(), 0, 4)
  return 1 + Math.round(((thursday.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getDay() + 6) % 7)) / 7)
}

/** "14:00:00" → "14:00" */
export function shortTime(time: string | null): string {
  return time ? time.slice(0, 5) : ''
}

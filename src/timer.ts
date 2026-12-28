import { ref } from 'vue'
import { todayIso } from './api'

// Der Timer steht außerhalb der Seite, damit er weiterläuft,
// wenn man zwischendurch in den Kalender wechselt.

export const ROUND_SECONDS = 25 * 60

export const secondsLeft = ref(ROUND_SECONDS)
export const running = ref(false)
export const rounds = ref(loadRounds())

let interval: ReturnType<typeof setInterval> | undefined
let endTime = 0 // Uhrzeit in Millisekunden, zu der die Runde fertig ist

export function startTimer() {
  if (running.value) return
  if (secondsLeft.value === 0) secondsLeft.value = ROUND_SECONDS
  rounds.value = loadRounds()
  endTime = Date.now() + secondsLeft.value * 1000
  running.value = true
  interval = setInterval(tick, 250)
}

export function pauseTimer() {
  clearInterval(interval)
  running.value = false
}

export function resetTimer() {
  pauseTimer()
  secondsLeft.value = ROUND_SECONDS
}

// Restzeit aus der Uhrzeit berechnen, so bleibt sie auch im Hintergrund genau
function tick() {
  secondsLeft.value = Math.max(0, Math.ceil((endTime - Date.now()) / 1000))
  if (secondsLeft.value === 0) {
    pauseTimer()
    rounds.value = loadRounds() + 1
    saveRounds()
  }
}

// 1500 → "25:00"
export function formatTime(seconds: number): string {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0')
  const s = String(seconds % 60).padStart(2, '0')
  return `${m}:${s}`
}

// ---------- Runden von heute (nur in diesem Browser gespeichert) ----------

function loadRounds(): number {
  try {
    return Number(localStorage.getItem(`fokus-${todayIso()}`) ?? 0)
  } catch {
    return 0
  }
}

function saveRounds() {
  try {
    localStorage.setItem(`fokus-${todayIso()}`, String(rounds.value))
  } catch {
    // ohne Speicher zählt die Runde nur bis zum Neuladen
  }
}

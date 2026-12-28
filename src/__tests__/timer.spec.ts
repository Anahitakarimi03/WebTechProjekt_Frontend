import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  formatTime,
  pauseTimer,
  resetTimer,
  ROUND_SECONDS,
  rounds,
  running,
  secondsLeft,
  startTimer,
} from '../timer'

describe('Fokus-Timer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    resetTimer()
  })
  afterEach(() => {
    resetTimer()
    vi.useRealTimers()
  })

  it('zeigt Sekunden als Minuten und Sekunden an', () => {
    expect(formatTime(1500)).toBe('25:00')
    expect(formatTime(65)).toBe('01:05')
  })

  it('zählt nach dem Start herunter und hält bei Pause an', () => {
    startTimer()
    vi.advanceTimersByTime(10_000)
    expect(secondsLeft.value).toBe(ROUND_SECONDS - 10)

    pauseTimer()
    vi.advanceTimersByTime(10_000)
    expect(secondsLeft.value).toBe(ROUND_SECONDS - 10)
  })

  it('zählt eine Runde, wenn die Zeit abgelaufen ist', () => {
    startTimer()
    vi.advanceTimersByTime(ROUND_SECONDS * 1000)
    expect(secondsLeft.value).toBe(0)
    expect(running.value).toBe(false)
    expect(rounds.value).toBe(1)
  })
})

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { fetchEntries, parseIso, toIsoDate, todayIso, type Entry } from './api'
import { themeFor } from './themes'

const props = defineProps<{ initialDate?: string }>()
const emit = defineEmits<{ select: [date: string] }>()

const start = parseIso(props.initialDate ?? todayIso())
const year = ref(start.getFullYear())
const month = ref(start.getMonth()) // 0 = Januar

const entries = ref<Entry[]>([])
const error = ref('')
const today = todayIso()

const theme = computed(() => themeFor(month.value))
const weekdays = ['MO', 'DI', 'MI', 'DO', 'FR', 'SA', 'SO']

interface Cell {
  day: number
  iso: string
  tasks: Entry[]
}

// Raster: leere Felder vor dem 1., danach alle Tage des Monats
const cells = computed<(Cell | null)[]>(() => {
  const firstWeekday = (new Date(year.value, month.value, 1).getDay() + 6) % 7 // Montag = 0
  const daysInMonth = new Date(year.value, month.value + 1, 0).getDate()
  const result: (Cell | null)[] = Array.from({ length: firstWeekday }, () => null)
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = toIsoDate(year.value, month.value, day)
    const tasks = entries.value
      .filter((e) => e.dueDate === iso)
      .sort((a, b) => Number(b.starred) - Number(a.starred))
    result.push({ day, iso, tasks })
  }
  while (result.length % 7 !== 0) result.push(null)
  return result
})

function changeMonth(step: number) {
  const d = new Date(year.value, month.value + step, 1)
  year.value = d.getFullYear()
  month.value = d.getMonth()
}

function goToToday() {
  const now = new Date()
  year.value = now.getFullYear()
  month.value = now.getMonth()
}

onMounted(async () => {
  try {
    entries.value = await fetchEntries()
  } catch {
    error.value = 'Backend nicht erreichbar 😕 Es wacht vielleicht gerade auf, lade gleich nochmal.'
  }
})
</script>

<template>
  <section class="sheet" :style="{ '--acc': theme.accent, '--acc-soft': theme.accentSoft }">
    <div class="checker"></div>

    <div class="inner">
      <div class="topline">
        <span class="label">{{ theme.season.toUpperCase() }}</span>
        <div class="nav">
          <button class="rbtn" title="Vorheriger Monat" @click="changeMonth(-1)">‹</button>
          <button class="rbtn" @click="goToToday">HEUTE</button>
          <button class="rbtn" title="Nächster Monat" @click="changeMonth(1)">›</button>
        </div>
      </div>

      <header class="head">
        <h2 class="month-title">{{ theme.name.toUpperCase() }}</h2>

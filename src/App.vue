<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import CalendarView from './CalendarView.vue'
import DayView from './DayView.vue'
import Planner from './Planner.vue'
import { todayIso } from './api'

type View = 'day' | 'calendar' | 'list'

const view = ref<View>('day')
const selectedDate = ref<string>(todayIso())

// Einfaches Routing über den #-Teil der URL,
// damit der Zurück-Button im Browser funktioniert:
//   (leer) oder #/        → Tagesplanung für heute
//   #/tag/2026-12-12      → Tagesplanung für diesen Tag
//   #/kalender            → Monatskalender
//   #/liste               → alle Aufgaben
function readHash() {
  const hash = window.location.hash
  const dayMatch = hash.match(/^#\/tag\/(\d{4}-\d{2}-\d{2})$/)
  if (dayMatch) {
    selectedDate.value = dayMatch[1]!
    view.value = 'day'
  } else if (hash === '#/kalender') {
    view.value = 'calendar'
  } else if (hash === '#/liste') {
    view.value = 'list'
  } else {
    selectedDate.value = todayIso()
    view.value = 'day'
  }
}

function openDay(date: string) {
  window.location.hash = date === todayIso() ? '#/' : `#/tag/${date}`
}

function openCalendar() {
  window.location.hash = '#/kalender'
}

onMounted(() => {
  readHash()
  window.addEventListener('hashchange', readHash)
})
onBeforeUnmount(() => window.removeEventListener('hashchange', readHash))
</script>

<template>
  <main class="page">
    <header class="header">
      <h1>My DailyPlanner <span class="spark">✦</span></h1>
      <nav class="tabs">
        <a href="#/" :class="{ active: view === 'day' }">Heute</a>
        <a href="#/kalender" :class="{ active: view === 'calendar' }">Kalender</a>
        <a href="#/liste" :class="{ active: view === 'list' }">Alle Aufgaben</a>
      </nav>
    </header>

    <DayView v-if="view === 'day'" :date="selectedDate" @calendar="openCalendar" @change="openDay" />
    <CalendarView v-else-if="view === 'calendar'" :initial-date="selectedDate" @select="openDay" />
    <Planner v-else />
  </main>
</template>

<!-- Gemeinsamer Retro-Journal-Stil für alle Seiten -->
<style>
:root {
  --ink: #1f1b17;
  --paper: #f6f1e7;
  --grid: #ddd5c6;
}
body {
  margin: 0;
  min-height: 100vh;
  background: #e4ddd0;
  color: var(--ink);
  font-family: 'Nunito', system-ui, -apple-system, sans-serif;
}
/* Creme, kariert */
.book,
.sheet,
.card-sheet {
  background-color: var(--paper);
  background-image:
    linear-gradient(var(--grid) 1px, transparent 1px),
    linear-gradient(90deg, var(--grid) 1px, transparent 1px);
  background-size: 22px 22px;
}
/* Etikett-Überschrift */
.label {
  display: inline-block;
  font: 700 11px 'Space Mono', monospace;
  letter-spacing: 0.12em;
  background: var(--ink);
  color: var(--paper);
  padding: 3px 9px;
  transform: rotate(-2deg);
}
.label.acc {
  background: var(--acc);
}
/* Retro-Knopf mit hartem Schatten */
.rbtn {
  font: 700 13px 'Space Mono', monospace;
  color: var(--ink);
  background: #fffcf4;
  border: 2.5px solid var(--ink);
  box-shadow: 3px 3px 0 var(--ink);
  padding: 3px 10px;
  min-width: 34px;
  cursor: pointer;
}
.rbtn:active {
  transform: translate(3px, 3px);
  box-shadow: none;
}
.rbtn.acc {
  background: var(--acc);
  color: var(--paper);
}
</style>

<style scoped>
.page {
  max-width: 1040px;
  margin: 0 auto;
  padding: 24px 14px 60px;
}
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 20px;
}
h1 {
  margin: 0;
  font: 700 2.4em 'Caveat', cursive;
}
.spark {
  color: #a3262a;
}
.tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.tabs a {
  text-decoration: none;
  color: var(--ink);
  font: 700 13px 'Space Mono', monospace;
  padding: 5px 12px;
  background: #fffcf4;
  border: 2.5px solid var(--ink);
  box-shadow: 3px 3px 0 var(--ink);
}
.tabs a.active {
  background: var(--ink);
  color: var(--paper);
}
</style>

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
        <span class="year">{{ year }}</span>
      </header>

      <p v-if="error" class="error">{{ error }}</p>

      <div class="weekdays">
        <span v-for="w in weekdays" :key="w">{{ w }}</span>
      </div>

      <div class="grid">
        <template v-for="(cell, i) in cells" :key="i">
          <button
            v-if="cell"
            :class="['day', { today: cell.iso === today, past: cell.iso < today }]"
            @click="emit('select', cell.iso)"
          >
            <span class="num">{{ cell.day }}</span>
            <span
              v-for="task in cell.tasks.slice(0, 3)"
              :key="task.id"
              :class="['chip', { star: task.starred, done: task.done }]"
            >
              {{ task.starred ? '★' : '•' }} {{ task.name }}
            </span>
            <span v-if="cell.tasks.length > 3" class="more">+{{ cell.tasks.length - 3 }}</span>
          </button>
          <div v-else class="day empty"></div>
        </template>
      </div>

      <p class="hint">✎ tippe auf einen Tag, um ihn zu planen</p>
    </div>
  </section>
</template>

<style scoped>
.sheet {
  border: 3px solid var(--ink);
  box-shadow: 8px 8px 0 var(--ink);
}
.checker {
  height: 14px;
  background: conic-gradient(var(--ink) 25%, transparent 0 50%, var(--ink) 0 75%, transparent 0) 0 0 / 14px 14px;
  border-bottom: 2px solid var(--ink);
}
.inner {
  padding: 18px 26px 22px;
}

/* Kopf */
.topline {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.nav {
  display: flex;
  gap: 6px;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 10px;
  margin: 14px 0 6px;
}
.month-title {
  margin: 0;
  font: 400 clamp(44px, 9vw, 84px) / 0.95 'Bagel Fat One', cursive;
  color: var(--paper);
  -webkit-text-stroke: 3px var(--ink);
  paint-order: stroke fill;
  text-shadow: 6px 6px 0 var(--acc);
}
.year {
  font: 700 20px 'Space Mono', monospace;
  border: 2.5px solid var(--ink);
  background: #fffcf4;
  padding: 0 8px;
  margin-bottom: 8px;
}
.error {
  color: var(--acc);
  font-weight: 700;
}

/* Raster */
.weekdays,
.grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
}
.weekdays {
  margin: 14px 0 4px;
  font: 700 12px 'Space Mono', monospace;
}
.weekdays span {
  padding-left: 4px;
}
.grid {
  border-left: 2.5px solid var(--ink);
  border-top: 2.5px solid var(--ink);
  background: rgba(255, 252, 244, 0.7);
}
.day {
  font: inherit;
  color: inherit;
  background: transparent;
  border: none;
  border-right: 2.5px solid var(--ink);
  border-bottom: 2.5px solid var(--ink);
  min-height: 92px;
  padding: 3px 5px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 1px;
  text-align: left;
  overflow: hidden;
  cursor: pointer;
}
.day:hover {
  background: var(--acc-soft);
}
.day.empty {
  cursor: default;
  background: repeating-linear-gradient(45deg, transparent 0 6px, rgba(31, 27, 23, 0.12) 6px 7px);
}
.num {
  font: 700 13px 'Space Mono', monospace;
  align-self: flex-start;
}
.day.past .num {
  opacity: 0.45;
}
.day.today .num {
  background: var(--acc);
  color: var(--paper);
  padding: 0 5px;
  opacity: 1;
}
.chip {
  font: 700 17px / 1.1 'Caveat', cursive;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.chip.star {
  color: var(--acc);
}
.chip.done {
  text-decoration: line-through;
  opacity: 0.45;
}
.more {
  font: 700 11px 'Space Mono', monospace;
}
.hint {
  text-align: center;
  margin: 12px 0 0;
  font: 700 20px 'Caveat', cursive;
}

@media (max-width: 600px) {
  .inner { padding: 14px 10px; }
  .day { min-height: 54px; padding: 2px 3px; }
  .chip, .more { display: none; }
  .day:has(.chip)::after {
    content: '●';
    font-size: 10px;
    color: var(--acc);
  }
}
</style>

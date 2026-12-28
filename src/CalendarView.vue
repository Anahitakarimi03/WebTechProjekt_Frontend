<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { fetchEntries, toIsoDate, todayIso, type Entry } from './api'
import { themeFor } from './themes'

const router = useRouter()

const now = new Date()
const year = ref(now.getFullYear())
const month = ref(now.getMonth()) // 0 = Januar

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
const tasks = entries.value.filter((e) => e.dueDate === iso)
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
// Klick auf einen Tag → Tagesplanung für diesen Tag öffnen
function openDay(iso: string) {
router.push(iso === today ? '/' : `/tag/${iso}`)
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
  <section class="sheet" :style="{ '--ground': theme.ground }">
    <div class="inner">
      <div class="topline">
        <span class="season">{{ theme.season }}</span>
        <div class="nav">
          <button class="rbtn" title="Vorheriger Monat" @click="changeMonth(-1)">‹</button>
          <button class="rbtn" @click="goToToday">Heute</button>
          <button class="rbtn" title="Nächster Monat" @click="changeMonth(1)">›</button>
        </div>
      </div>

      <header class="head">
        <h2 class="month-title">{{ theme.name }}</h2>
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
            @click="openDay(cell.iso)"
          >
            <span class="num">{{ cell.day }}</span>
            <span
              v-for="task in cell.tasks.slice(0, 3)"
              :key="task.id"
              :class="['chip', { star: task.starred, done: task.done }]"
            >
              {{ task.name }}
            </span>
            <span v-if="cell.tasks.length > 3" class="more">+{{ cell.tasks.length - 3 }}</span>
          </button>
          <div v-else class="day empty"></div>
        </template>
      </div>

      <p class="hint">Tippe auf einen Tag, um ihn zu planen</p>
    </div>
  </section>
</template>

<style scoped>
/* andere Bogenfarben als auf den übrigen Seiten */
.sheet {
  --arc1: #fff;
  --arc2: var(--pink);
  --arc3: var(--teal);
}

/* Kopf */
.topline {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.season {
  padding: 5px 14px;
  border-radius: 999px;
  background: var(--ink);
  color: #fff;
  font-weight: 900;
}
.nav {
  display: flex;
  gap: 8px;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 10px;
  margin: 12px 0 20px;
}
.month-title {
  margin: 0;
  font: 400 clamp(44px, 8vw, 88px) / 1 'Bagel Fat One', cursive;
  color: #fff;
  text-shadow: 0.035em 0.035em 0 var(--red), 0.07em 0.07em 0 var(--teal), 0.105em 0.105em 0 var(--ink);
}
.year {
  padding: 5px 16px;
  border: 3px solid var(--ink);
  border-radius: 999px;
  background: #fff;
  font-size: 19px;
  font-weight: 900;
}
.error {
  padding: 10px 16px;
  border: 3px solid var(--ink);
  border-radius: 16px;
  background: #fff;
}

/* Raster */
.weekdays,
.grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  border: 4px solid var(--ink);
  box-shadow: 8px 8px 0 var(--ink);
  overflow: hidden;
}
.weekdays {
  border-bottom: none;
  border-radius: 28px 28px 0 0;
  background: var(--teal);
  color: #fff;
  text-align: center;
  font-weight: 900;
}
.weekdays span {
  padding: 10px 0;
}
.grid {
  gap: 3px;
  border-top-width: 3px;
  border-radius: 0 0 28px 28px;
  background: var(--ink);
}
.day {
  border: none;
  min-width: 0;
  min-height: 104px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
  background: #fff;
  text-align: left;
}
.day:hover {
  background: #e3f4f0;
}
.day.empty {
  background: var(--ground);
}
.num {
  align-self: flex-start;
  box-sizing: border-box;
  min-width: 30px;
  padding: 3px 6px;
  border-radius: 999px;
  text-align: center;
  font-weight: 900;
}
.day.past .num {
  opacity: 0.65;
}
.day.today .num {
  background: var(--red);
}
.chip {
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--orange);
  font-size: 14px;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.chip.star {
  background: var(--pink);
}
.chip.done {
  background: #ece6e6;
  text-decoration: line-through;
}
.more {
  padding-left: 9px;
  font-size: 14px;
}
.hint {
  margin: 24px 0 0;
}

@media (max-width: 600px) {
  .day {
    min-height: 60px;
    padding: 3px;
  }
  /* auf dem Handy nur ein Farbstreifen statt Text */
  .chip {
    height: 8px;
    padding: 0;
    font-size: 0;
  }
  .more {
    display: none;
  }
}
</style>

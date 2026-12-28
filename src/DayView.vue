<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  createEntry,
  deleteEntry,
  fetchDayPlan,
  fetchEntries,
  parseIso,
  saveDayPlan,
  shiftDays,
  shortTime,
  todayIso,
  updateEntry,
  type Entry,
} from './api'

// Das Datum kommt vom Router (siehe router/index.ts)
const props = defineProps<{ date: string }>()
const router = useRouter()

const MOODS = ['😄', '🙂', '😐', '🙁', '😢']
const HABITS = [
  { key: 'water', label: 'Wasser', max: 8 },
  { key: 'move', label: 'Bewegung', max: 1 },
  { key: 'read', label: 'Lesen', max: 1 },
]

// ---------- Datum ----------
const today = todayIso()
const isToday = computed(() => props.date === today)
const weekdayName = computed(() =>
  parseIso(props.date).toLocaleDateString('de-DE', { weekday: 'long' }),
)
const dateText = computed(() => formatDate(props.date))

// "2026-12-13" → "13.12.2026"
function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

function goToDay(date: string) {
  router.push(date === today ? '/' : `/tag/${date}`)
}

// ---------- Daten aus dem Backend ----------
const entries = ref<Entry[]>([])
const mood = ref<string | null>(null)
const note = ref('')
const habits = ref<Record<string, number>>({})

const loading = ref(true)
const error = ref('')
const saved = ref(false)

async function load() {
  loading.value = true
  error.value = ''
  try {
    entries.value = await fetchEntries()
    const plan = await fetchDayPlan(props.date)
    mood.value = plan.mood
    note.value = plan.note ?? ''
    habits.value = plan.habits ? JSON.parse(plan.habits) : {}
  } catch {
    error.value = 'Backend nicht erreichbar 😕 Es wacht vielleicht gerade auf, lade gleich nochmal.'
  }
  loading.value = false
}

// beim Start und immer wenn sich das Datum ändert neu laden
watch(() => props.date, load, { immediate: true })

// ---------- Listen für die Anzeige ----------
const dayTasks = computed(() => entries.value.filter((e) => e.dueDate === props.date))
const top3 = computed(() => dayTasks.value.filter((e) => e.starred))
const otherTasks = computed(() => dayTasks.value.filter((e) => !e.starred))
const doneCount = computed(() => dayTasks.value.filter((e) => e.done).length)
// Fortschritt in Prozent für den Balken oben
const progress = computed(() =>
  dayTasks.value.length === 0 ? 0 : (doneCount.value / dayTasks.value.length) * 100,
)

// Zeitplan: alle Aufgaben mit Uhrzeit, nach Uhrzeit sortiert
const schedule = computed(() =>
  dayTasks.value.filter((e) => e.time !== null).sort((a, b) => (a.time! < b.time! ? -1 : 1)),
)

// unerledigte Aufgaben von früheren Tagen (nur auf der Seite von heute)
const leftovers = computed(() => {
  if (!isToday.value) return []
  return entries.value.filter((e) => !e.done && e.dueDate !== null && e.dueDate < today)
})

// ---------- Aufgaben anlegen, ändern, löschen ----------
const newName = ref('')
const newTime = ref('')
const newStar = ref(false)

async function addTask() {
  if (newName.value.trim() === '') return
  const created = await createEntry({
    name: newName.value.trim(),
    done: false,
    dueDate: props.date,
    priority: newStar.value ? 'HIGH' : 'MEDIUM',
    time: newTime.value || null,
    starred: newStar.value,
  })
  entries.value.push(created)
  newName.value = ''
  newTime.value = ''
  newStar.value = false
}

// ersetzt den alten Eintrag in der Liste durch die Antwort vom Backend
function replaceEntry(changed: Entry) {
  const index = entries.value.findIndex((e) => e.id === changed.id)
  entries.value[index] = changed
}

async function toggleDone(task: Entry) {
  replaceEntry(await updateEntry({ ...task, done: !task.done }))
}

async function toggleStar(task: Entry) {
  if (!task.starred && top3.value.length >= 3) {
    alert('Es gibt nur 3 Top-Aufgaben – entferne erst einen Stern.')
    return
  }
  replaceEntry(await updateEntry({ ...task, starred: !task.starred }))
}

async function moveTo(task: Entry, date: string) {
  replaceEntry(await updateEntry({ ...task, dueDate: date }))
}

async function removeTask(task: Entry) {
  await deleteEntry(task.id)
  entries.value = entries.value.filter((e) => e.id !== task.id)
}

// ---------- Stimmung, Gewohnheiten, Notizen ----------
function setMood(m: string) {
  mood.value = m
  saved.value = false
}

function setHabit(key: string, count: number) {
  // nochmal auf das gleiche Kästchen klicken = eins weniger
  habits.value[key] = habits.value[key] === count ? count - 1 : count
  saved.value = false
}

async function savePlan() {
  await saveDayPlan({
    planDate: props.date,
    mood: mood.value,
    note: note.value,
    habits: JSON.stringify(habits.value),
  })
  saved.value = true
}
</script>

<template>
  <section class="book">
    <!-- ================= KOPF ================= -->
    <div class="nav">
      <RouterLink to="/kalender" class="rbtn">‹ Kalender</RouterLink>
      <div class="nav-right">
        <button v-if="!isToday" class="rbtn acc" @click="goToDay(today)">Heute</button>
        <button class="rbtn" title="Vorheriger Tag" @click="goToDay(shiftDays(date, -1))">‹</button>
        <button class="rbtn" title="Nächster Tag" @click="goToDay(shiftDays(date, 1))">›</button>
      </div>
    </div>
    <header class="head box-card">
      <h2 class="weekday">{{ weekdayName }}</h2>
      <p class="subline">{{ dateText }}</p>
      <div class="mood">
        <span class="mini-label">Stimmung</span>
        <button
          v-for="m in MOODS"
          :key="m"
          :class="['mood-btn', { on: mood === m }]"
          @click="setMood(m)"
        >
          {{ m }}
        </button>
      </div>
      <!-- Fortschritt -->
      <div v-if="dayTasks.length > 0" class="progress">
        <span>{{ doneCount }} von {{ dayTasks.length }} erledigt</span>
        <div class="bar"><div class="bar-fill" :style="{ width: progress + '%' }"></div></div>
      </div>
    </header>

    <!-- ================= LINKE SEITE ================= -->
    <div class="page left box-card">
      <p v-if="loading" class="info">Lade deinen Tag … 🐌</p>
      <p v-else-if="error" class="info error">{{ error }}</p>

      <template v-else>
        <!-- Top 3 -->
        <h3 class="label acc">Top 3</h3>
        <div v-for="(t, i) in top3" :key="t.id" :class="['card', { done: t.done }]">
          <span class="num">{{ i + 1 }}</span>
          <span class="text">{{ t.name }}</span>
          <span v-if="t.time" class="time">{{ shortTime(t.time) }}</span>
          <button class="icon star" title="Stern entfernen" @click="toggleStar(t)">★</button>
          <button class="box" @click="toggleDone(t)">{{ t.done ? '✓' : '' }}</button>
        </div>
        <p v-if="top3.length === 0" class="empty">
          markiere bis zu 3 Aufgaben mit ☆ – sie landen dann hier
        </p>

        <!-- Weitere Aufgaben -->
        <h3 class="label">Aufgaben</h3>
        <ul class="tasks">
          <li v-for="t in otherTasks" :key="t.id" :class="['task', { done: t.done }]">
            <button class="sig" @click="toggleDone(t)">{{ t.done ? '✓' : '' }}</button>
            <span class="text">{{ t.name }}</span>
            <span v-if="t.time" class="time">{{ shortTime(t.time) }}</span>
            <button class="icon" title="zu den Top 3" @click="toggleStar(t)">☆</button>
            <button class="icon small" title="auf morgen" @click="moveTo(t, shiftDays(date, 1))">
              › morgen
            </button>
            <button class="icon" title="löschen" @click="removeTask(t)">🗑</button>
          </li>
        </ul>

        <!-- Neue Aufgabe -->
        <form class="add" @submit.prevent="addTask">
          <input v-model="newName" class="add-input" placeholder="+ neue Aufgabe …" />
          <input v-model="newTime" type="time" class="time-input" title="Uhrzeit (optional)" />
          <button
            type="button"
            :class="['rbtn', 'star-btn', { on: newStar }]"
            @click="newStar = !newStar"
          >
            {{ newStar ? '★' : '☆' }}
          </button>
          <button type="submit" class="rbtn">+</button>
        </form>

        <!-- Von gestern übrig -->
        <template v-if="leftovers.length > 0">
          <h3 class="label">Noch offen · {{ leftovers.length }}</h3>
          <div class="coupon">
            <div v-for="t in leftovers" :key="t.id" class="left-row">
              <span class="text">{{ t.name }}</span>
              <span class="since">vom {{ formatDate(t.dueDate!) }}</span>
              <button class="pill" @click="moveTo(t, today)">Heute</button>
              <button class="pill" @click="moveTo(t, shiftDays(today, 1))">Morgen</button>
              <button class="pill" @click="removeTask(t)">×</button>
            </div>
          </div>
        </template>
      </template>
    </div>

    <!-- ================= RECHTE SEITE ================= -->
    <div v-if="!loading && !error" class="page right">
      <!-- Zeitplan -->
      <div class="box-card pink">
        <h3 class="label">Zeitplan</h3>
        <div class="timeline">
          <div
            v-for="t in schedule"
            :key="t.id"
            :class="['event', { hi: t.starred, done: t.done }]"
          >
            <b>{{ shortTime(t.time) }}</b>
            <span>{{ t.name }}</span>
          </div>
          <p v-if="schedule.length === 0" class="empty">
            noch keine Termine – gib einer Aufgabe eine Uhrzeit
          </p>
        </div>
      </div>

      <!-- Gewohnheiten -->
      <div class="box-card mint">
        <h3 class="label">Gewohnheiten</h3>
        <div class="habits">
          <template v-for="h in HABITS" :key="h.key">
            <span class="habit-name">{{ h.label }}</span>
            <span class="habit-boxes">
              <button
                v-for="n in h.max"
                :key="n"
                :class="['hbox', { on: (habits[h.key] ?? 0) >= n }]"
                @click="setHabit(h.key, n)"
              ></button>
            </span>
          </template>
        </div>
      </div>

      <!-- Notizen -->
      <div class="box-card orange">
        <h3 class="label">Notizen</h3>
        <textarea
          v-model="note"
          class="note"
          placeholder="Gedanken, Ideen, Dankbarkeit …"
          @input="saved = false"
        ></textarea>

        <div class="save-row">
          <button class="rbtn" @click="savePlan">Speichern</button>
          <span v-if="saved" class="saved">gespeichert ✓</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* ---------- Aufteilung ---------- */
.book {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
  gap: 22px;
  align-items: start;
}
.nav,
.head {
  grid-column: 1 / -1;
}
.right {
  display: flex;
  flex-direction: column;
  gap: 22px;
}
.box-card.pink {
  background: var(--pink);
}
.box-card.mint {
  background: var(--mint);
}
.box-card.orange {
  background: var(--orange);
}

/* ---------- Kopf ---------- */
.nav,
.nav-right {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 360px);
  gap: 6px 24px;
  align-items: center;
  background: var(--teal);
  color: #fff;
}
.weekday {
  margin: 0;
  font:
    400 clamp(38px, 7.5vw, 84px) / 1 'Bagel Fat One',
    cursive;
  text-shadow:
    0.035em 0.035em 0 var(--red),
    0.07em 0.07em 0 var(--orange),
    0.105em 0.105em 0 var(--ink);
}
.subline {
  grid-column: 1;
  margin: 10px 0 0;
}
.mood {
  grid-column: 2;
  grid-row: 1;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}
.mini-label {
  width: 100%;
  font-weight: 900;
}
.mood-btn {
  width: 44px;
  height: 44px;
  padding: 0;
  border: 3px solid var(--ink);
  border-radius: 50%;
  background: #fff;
  font-size: 20px;
}
.mood-btn.on {
  background: var(--pink);
  box-shadow: 3px 3px 0 var(--ink);
}
.progress {
  grid-column: 2;
  grid-row: 2;
  font-weight: 900;
}
.bar {
  height: 20px;
  margin-top: 5px;
  border: 3px solid var(--ink);
  border-radius: 999px;
  background: #fff;
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  background: var(--orange);
  transition: width 0.3s;
}

/* ---------- Allgemein ---------- */
.info {
  text-align: center;
  padding: 24px 0;
}
.empty {
  margin: 0;
}
.text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.time {
  font-size: 15px;
}
.icon {
  min-width: 34px;
  min-height: 40px;
  padding: 0 4px;
  border: none;
  background: none;
}
.icon.small {
  font-size: 15px;
}
.done .text,
.event.done span {
  text-decoration: line-through;
}

/* ---------- Top 3 ---------- */
.card {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 58px;
  box-sizing: border-box;
  margin-bottom: 10px;
  padding: 8px 14px;
  border: 3px solid var(--ink);
  border-radius: 18px;
  background: var(--pink);
  font-size: 19px;
  font-weight: 900;
}
.card:nth-of-type(2) {
  background: var(--mint);
}
.card:nth-of-type(3) {
  background: var(--orange);
}
.num {
  font:
    400 24px 'Bagel Fat One',
    cursive;
}
.box,
.sig {
  flex: none;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 3px solid var(--ink);
  border-radius: 50%;
  background: #fff;
  line-height: 1;
}

/* ---------- Aufgaben ---------- */
.card + .label,
.empty + .label,
.add + .label {
  margin-top: 24px;
}
.tasks {
  list-style: none;
  margin: 0;
  padding: 0;
}
.task {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 50px;
  border-bottom: 3px dotted var(--ink);
  font-weight: 800;
}
.task.done .sig {
  background: var(--mint);
}

/* ---------- Neue Aufgabe ---------- */
.add {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}
.add-input,
.time-input {
  box-sizing: border-box;
  min-height: 44px;
  padding: 6px 16px;
  border: 3px solid var(--ink);
  border-radius: 999px;
  background: #fff;
}
.add-input {
  flex: 1 1 180px;
  min-width: 0;
}
.star-btn.on {
  background: var(--pink);
}

/* ---------- Noch offen ---------- */
.left-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 7px 0;
}
.since {
  font-size: 15px;
}
.pill {
  min-height: 36px;
  padding: 3px 13px;
  border: 3px solid var(--ink);
  border-radius: 999px;
  background: #fff;
  font-size: 15px;
  font-weight: 900;
}

/* ---------- Zeitplan ---------- */
.event {
  display: flex;
  gap: 12px;
  margin: 8px 0;
}
.event b {
  font-weight: 900;
}

/* ---------- Gewohnheiten ---------- */
.habits {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 12px 14px;
}
.habit-name {
  font-weight: 900;
}
.habit-boxes {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.hbox {
  width: 24px;
  height: 24px;
  padding: 0;
  border: 3px solid var(--ink);
  border-radius: 7px;
  background: #fff;
}
.hbox.on {
  background: var(--red);
}

/* ---------- Notizen ---------- */
.note {
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-height: 110px;
  padding: 11px 14px;
  border: 3px solid var(--ink);
  border-radius: 16px;
  background: #fff;
  resize: vertical;
}
.save-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

/* ---------- Handy: alles untereinander ---------- */
@media (max-width: 760px) {
  .book,
  .head {
    grid-template-columns: minmax(0, 1fr);
  }
  .left,
  .right,
  .mood,
  .progress {
    grid-column: 1;
    grid-row: auto;
  }
}
</style>

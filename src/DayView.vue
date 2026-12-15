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
import { themeFor } from './themes'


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
const theme = computed(() => themeFor(parseIso(props.date).getMonth()))
const weekdayName = computed(() => parseIso(props.date).toLocaleDateString('de-DE', { weekday: 'long' }))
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
  <section class="book" :style="{ '--acc': theme.accent, '--acc-soft': theme.accentSoft }">
    <!-- ================= LINKE SEITE ================= -->
    <div class="page left">
      <div class="checker"></div>

      <div class="nav">
        <RouterLink to="/kalender" class="rbtn">‹ Kalender</RouterLink>
        <div class="nav-right">
          <button v-if="!isToday" class="rbtn acc" @click="goToDay(today)">HEUTE</button>
          <button class="rbtn" title="Vorheriger Tag" @click="goToDay(shiftDays(date, -1))">‹</button>
          <button class="rbtn" title="Nächster Tag" @click="goToDay(shiftDays(date, 1))">›</button>
        </div>
      </div>

      <header class="head">
        <h2 class="weekday">{{ weekdayName.toUpperCase() }}</h2>
        <p class="subline">{{ dateText }}</p>
        <div class="mood">
          <span class="mini-label">STIMMUNG</span>
          <button
            v-for="m in MOODS"
            :key="m"
            :class="['mood-btn', { on: mood === m }]"
            @click="setMood(m)"
          >
            {{ m }}
          </button>
        </div>
      </header>

      <p v-if="loading" class="info">Lade deinen Tag … 🐌</p>
      <p v-else-if="error" class="info error">{{ error }}</p>

      <template v-else>
        <!-- Top 3 -->
        <h3 class="label acc">★ TOP 3</h3>
        <div v-for="(t, i) in top3" :key="t.id" :class="['card', { done: t.done }]">
          <span class="num">{{ i + 1 }}</span>
          <span class="text">{{ t.name }}</span>
          <span v-if="t.time" class="time">{{ shortTime(t.time) }}</span>
          <button class="icon star" title="Stern entfernen" @click="toggleStar(t)">★</button>
          <button class="box" @click="toggleDone(t)">{{ t.done ? '✓' : '' }}</button>
        </div>
        <p v-if="top3.length === 0" class="empty">markiere bis zu 3 Aufgaben mit ☆ – sie landen dann hier</p>

        <!-- Weitere Aufgaben -->
        <h3 class="label">AUFGABEN</h3>
        <ul class="tasks">
          <li v-for="t in otherTasks" :key="t.id" :class="['task', { done: t.done }]">
            <button class="sig" @click="toggleDone(t)">{{ t.done ? '×' : '•' }}</button>
            <span class="text">{{ t.name }}</span>
            <span v-if="t.time" class="time">{{ shortTime(t.time) }}</span>
            <button class="icon" title="zu den Top 3" @click="toggleStar(t)">☆</button>
            <button class="icon small" title="auf morgen" @click="moveTo(t, shiftDays(date, 1))">› morgen</button>
            <button class="icon" title="löschen" @click="removeTask(t)">🗑</button>
          </li>
        </ul>

        <!-- Neue Aufgabe -->
        <form class="add" @submit.prevent="addTask">
          <input v-model="newName" class="add-input" placeholder="+ neue Aufgabe …" />
          <input v-model="newTime" type="time" class="time-input" title="Uhrzeit (optional)" />
          <button type="button" :class="['rbtn', 'star-btn', { on: newStar }]" @click="newStar = !newStar">
            {{ newStar ? '★' : '☆' }}
          </button>
          <button type="submit" class="rbtn">+</button>
        </form>
        <p class="key">• OFFEN × ERLEDIGT ☆ TOP 3 · Uhrzeit ist optional</p>

        <!-- Von gestern übrig -->
        <template v-if="leftovers.length > 0">
          <h3 class="label">VON GESTERN ÜBRIG · {{ leftovers.length }}</h3>
          <div class="coupon">
            <div v-for="t in leftovers" :key="t.id" class="left-row">
              <span class="text">• {{ t.name }}</span>
              <span class="since">vom {{ formatDate(t.dueDate!) }}</span>
              <button class="pill" @click="moveTo(t, today)">HEUTE</button>
              <button class="pill" @click="moveTo(t, shiftDays(today, 1))">MORGEN</button>
              <button class="pill" @click="removeTask(t)">×</button>
            </div>
          </div>
        </template>
      </template>
    </div>

    <!-- ================= RECHTE SEITE ================= -->
    <div v-if="!loading && !error" class="page right">
      <div class="checker"></div>

      <!-- Zeitplan -->
      <h3 class="label" style="margin-top: 0">ZEITPLAN</h3>
      <div class="timeline">
        <div v-for="t in schedule" :key="t.id" :class="['event', { hi: t.starred, done: t.done }]">
          <b>{{ shortTime(t.time) }}</b>
          <span>{{ t.name }}</span>
        </div>
        <p v-if="schedule.length === 0" class="empty">noch keine Termine – gib einer Aufgabe eine Uhrzeit</p>
      </div>

      <!-- Gewohnheiten -->
      <h3 class="label">GEWOHNHEITEN</h3>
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

      <!-- Notizen -->
      <h3 class="label">NOTIZEN</h3>
      <textarea
        v-model="note"
        class="note"
        placeholder="Gedanken, Ideen, Dankbarkeit …"
        @input="saved = false"
      ></textarea>

      <div class="save-row">
        <button class="rbtn acc" @click="savePlan">SPEICHERN</button>
        <span v-if="saved" class="saved">gespeichert ✓</span>
      </div>

      <!-- Stempel -->
      <div v-if="dayTasks.length > 0" class="stamp">
        <div>
          <b>{{ doneCount }}/{{ dayTasks.length }}</b>
          ERLEDIGT
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* ---------- Buch mit zwei Seiten ---------- */
.book {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  border: 3px solid var(--ink);
  box-shadow: 8px 8px 0 var(--ink);
}
.page {
  position: relative;
  padding: 0 30px 28px;
  min-height: 720px;
}
.left {
  border-right: 3px solid var(--ink);
}
.checker {
  height: 14px;
  margin: 0 -30px 18px;
  background: conic-gradient(var(--ink) 25%, transparent 0 50%, var(--ink) 0 75%, transparent 0) 0 0 / 14px 14px;
  border-bottom: 2px solid var(--ink);
}

/* ---------- Kopf ---------- */
.nav,
.nav-right {
  display: flex;
  justify-content: space-between;
  gap: 6px;
}
.nav a {
  text-decoration: none;
}
.weekday {
  margin: 14px 0 0;
  font: 400 clamp(40px, 6.5vw, 64px) / 0.95 'Bagel Fat One', cursive;
  color: var(--paper);
  -webkit-text-stroke: 3px var(--ink);
  paint-order: stroke fill;
  text-shadow: 5px 5px 0 var(--acc);
}
.subline {
  margin: 8px 0 0;
  font: 700 12px 'Space Mono', monospace;
  letter-spacing: 0.08em;
}
.mood {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
}
.mini-label {
  font: 700 11px 'Space Mono', monospace;
}
.mood-btn {
  width: 32px;
  height: 32px;
  border: 2.5px solid var(--ink);
  border-radius: 50%;
  background: transparent;
  font-size: 16px;
  filter: grayscale(1);
  opacity: 0.4;
  cursor: pointer;
}
.mood-btn.on {
  filter: none;
  opacity: 1;
  box-shadow: 2px 2px 0 var(--acc);
}

/* ---------- Allgemein ---------- */
.label {
  margin: 20px 0 10px;
}
.info {
  text-align: center;
  font: 700 22px 'Caveat', cursive;
  padding: 30px 0;
}
.error {
  color: var(--acc);
}
.empty {
  margin: 0;
  font: 700 19px 'Caveat', cursive;
  opacity: 0.5;
}
.text {
  flex: 1;
  min-width: 0;
}
.time {
  font: 700 12px 'Space Mono', monospace;
}
.icon {
  border: none;
  background: none;
  cursor: pointer;
  font: 700 16px 'Space Mono', monospace;
  color: inherit;
  padding: 0 3px;
  opacity: 0.5;
}
.icon:hover {
  opacity: 1;
}
.icon.small {
  font-size: 11px;
}
.icon.star {
  color: var(--acc);
  opacity: 1;
}

/* ---------- Top 3 ---------- */
.card {
  display: flex;
  align-items: center;
  gap: 10px;
  border: 2.5px solid var(--ink);
  background: #fffcf4;
  box-shadow: 3px 3px 0 var(--ink);
  padding: 3px 10px;
  margin-bottom: 9px;
  font: 700 24px / 1.35 'Caveat', cursive;
}
.num {
  font: 400 22px 'Bagel Fat One', cursive;
  color: var(--acc);
  -webkit-text-stroke: 1.5px var(--ink);
  paint-order: stroke fill;
  width: 20px;
}
.box {
  width: 22px;
  height: 22px;
  border: 2.5px solid var(--ink);
  background: transparent;
  font: 700 14px 'Space Mono', monospace;
  cursor: pointer;
  padding: 0;
}
.card.done .box {
  background: var(--ink);
  color: var(--paper);
}
.done .text,
.event.done span {
  text-decoration: line-through;
  text-decoration-color: var(--acc);
  text-decoration-thickness: 2.5px;
  opacity: 0.55;
}

/* ---------- Aufgaben ---------- */
.tasks {
  list-style: none;
  margin: 0;
  padding: 0;
}
.task {
  display: flex;
  align-items: baseline;
  gap: 6px;
  border-bottom: 2px dotted rgba(31, 27, 23, 0.35);
  padding: 2px 0;
  font: 700 23px / 1.35 'Caveat', cursive;
}
.sig {
  width: 18px;
  border: none;
  background: none;
  font: 700 18px 'Space Mono', monospace;
  cursor: pointer;
  padding: 0;
  color: inherit;
}
.task.done .sig {
  color: var(--acc);
}

/* ---------- Neue Aufgabe ---------- */
.add {
  display: flex;
  gap: 6px;
  margin-top: 10px;
  align-items: center;
}
.add-input {
  flex: 1;
  min-width: 0;
  border: none;
  border-bottom: 2px solid var(--ink);
  background: transparent;
  font: 700 21px 'Caveat', cursive;
  padding: 2px 4px;
  outline: none;
}
.time-input {
  font: 700 12px 'Space Mono', monospace;
  border: 2px solid var(--ink);
  background: #fffcf4;
  padding: 2px 4px;
}
.star-btn {
  color: var(--acc);
}
.star-btn.on {
  background: var(--acc);
  color: var(--paper);
}
.key {
  margin: 8px 0 0;
  font: 10px 'Space Mono', monospace;
  opacity: 0.6;
}

/* ---------- Von gestern übrig ---------- */
.coupon {
  border: 2.5px dashed var(--ink);
  padding: 8px 10px;
}
.left-row {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  font: 700 21px 'Caveat', cursive;
}
.since {
  font: 11px 'Space Mono', monospace;
  opacity: 0.65;
}
.pill {
  font: 700 10px 'Space Mono', monospace;
  border: 2px solid var(--ink);
  background: #fffcf4;
  padding: 1px 6px;
  cursor: pointer;
}

/* ---------- Zeitplan ---------- */
.timeline {
  border-left: 3px solid var(--ink);
  margin-left: 52px;
  padding-left: 16px;
}
.event {
  position: relative;
  margin: 8px 0;
  font: 700 23px 'Caveat', cursive;
}
.event b {
  position: absolute;
  left: -72px;
  top: 6px;
  font: 700 12px 'Space Mono', monospace;
}
.event::before {
  content: '';
  position: absolute;
  left: -24px;
  top: 10px;
  width: 12px;
  height: 12px;
  background: var(--paper);
  border: 3px solid var(--ink);
}
.event.hi::before {
  background: var(--acc);
}

/* ---------- Gewohnheiten ---------- */
.habits {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 14px;
  align-items: center;
}
.habit-name {
  font: 700 22px 'Caveat', cursive;
}
.habit-boxes {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.hbox {
  width: 20px;
  height: 20px;
  border: 2.5px solid var(--ink);
  background: transparent;
  cursor: pointer;
  padding: 0;
}
.hbox.on {
  background: var(--ink);
}

/* ---------- Notizen ---------- */
.note {
  width: 100%;
  min-height: 140px;
  resize: vertical;
  border: none;
  outline: none;
  background: repeating-linear-gradient(transparent 0 29px, rgba(31, 27, 23, 0.3) 29px 30px);
  font: 700 22px / 30px 'Caveat', cursive;
  padding: 0 2px;
}
.save-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 10px;
}
.saved {
  font: 700 12px 'Space Mono', monospace;
}

/* ---------- Stempel ---------- */
.stamp {
  position: absolute;
  right: 26px;
  bottom: 24px;
  width: 110px;
  height: 110px;
  border: 3px solid var(--acc);
  border-radius: 50%;
  display: grid;
  place-items: center;
  text-align: center;
  color: var(--acc);
  font: 700 11px / 1.3 'Space Mono', monospace;
  transform: rotate(-12deg);
  opacity: 0.85;
}
.stamp b {
  display: block;
  font: 400 26px 'Bagel Fat One', cursive;
}

/* ---------- Handy: Seiten untereinander ---------- */
@media (max-width: 760px) {
  .book {
    grid-template-columns: minmax(0, 1fr);
  }
  .left {
    border-right: none;
    border-bottom: 3px solid var(--ink);
  }
  .page {
    min-height: 0;
    padding: 0 16px 22px;
  }
  .checker {
    margin: 0 -16px 16px;
  }
  .right {
    padding-bottom: 150px;
  }
}
</style>

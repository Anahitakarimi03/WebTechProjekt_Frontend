<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import {
  createEntry,
  deleteEntry,
  fetchDayPlan,
  fetchEntries,
  isoWeek,
  parseIso,
  saveDayPlan,
  shiftDays,
  shortTime,
  todayIso,
  updateEntry,
  type Entry,
} from './api'
import { themeFor } from './themes'

const props = defineProps<{ date: string }>()
const emit = defineEmits<{ calendar: []; change: [date: string] }>()

const MOODS = ['😄', '🙂', '😐', '🙁', '😢']
const WEEK_LETTERS = ['M', 'D', 'M', 'D', 'F', 'S', 'S']
const SHORT_DAYS = ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.']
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
const weekdayIndex = computed(() => (parseIso(props.date).getDay() + 6) % 7)
const dateLine = computed(() => {
  const [y, m, d] = props.date.split('-')
  return `${d}.${m}.${y} · KW ${isoWeek(props.date)}`
})

// aktuelle Uhrzeit für die "jetzt"-Linie, jede Minute neu
const nowTime = ref(currentTime())
function currentTime(): string {
  const n = new Date()
  return `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`
}
let clock: ReturnType<typeof setInterval> | undefined
onMounted(() => (clock = setInterval(() => (nowTime.value = currentTime()), 60000)))
onBeforeUnmount(() => clearInterval(clock))

// ---------- Daten ----------
const entries = ref<Entry[]>([])
const mood = ref<string | null>(null)
const note = ref('')
const habits = ref<Record<string, number>>({})

const loading = ref(true)
const error = ref('')
const hint = ref('')
const saveState = ref<'idle' | 'saving' | 'saved'>('idle')
let ready = false
let saveTimer: ReturnType<typeof setTimeout> | undefined

function byTime(a: Entry, b: Entry): number {
  if (a.time && b.time) return a.time < b.time ? -1 : 1
  if (a.time) return -1
  if (b.time) return 1
  return a.id - b.id
}

const dayTasks = computed(() => entries.value.filter((e) => e.dueDate === props.date))
const top3 = computed(() => dayTasks.value.filter((e) => e.starred).sort(byTime))
const others = computed(() => dayTasks.value.filter((e) => !e.starred).sort(byTime))
const doneCount = computed(() => dayTasks.value.filter((e) => e.done).length)

// unerledigte Aufgaben von früheren Tagen (nur auf der Seite von heute)
const leftovers = computed(() =>
  isToday.value
    ? entries.value
      .filter((e) => !e.done && e.dueDate !== null && e.dueDate < today)
      .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1))
    : [],
)
function since(entry: Entry): string {
  return 'seit ' + SHORT_DAYS[parseIso(entry.dueDate!).getDay()]
}

// Serie: wie viele Tage hintereinander alle Top-Aufgaben erledigt wurden
const streak = computed(() => {
  const topsOf = (d: string) => entries.value.filter((e) => e.dueDate === d && e.starred)
  const complete = (d: string) => {
    const tops = topsOf(d)
    return tops.length > 0 && tops.every((e) => e.done)
  }
  let day = complete(today) ? today : shiftDays(today, -1)
  let count = 0
  while (count < 366 && complete(day)) {
    count++
    day = shiftDays(day, -1)
  }
  return count
})

// Zeitplan: Termine, freie Lücken und die "jetzt"-Linie
type Row = { kind: 'event'; task: Entry } | { kind: 'free'; until: string } | { kind: 'now' }
const timeline = computed<Row[]>(() => {
  const events = dayTasks.value.filter((e) => e.time).sort(byTime)
  const rows: Row[] = []
  let nowPlaced = !isToday.value
  events.forEach((task, i) => {
    const t = shortTime(task.time)
    if (!nowPlaced && nowTime.value < t) {
      rows.push({ kind: 'now' })
      nowPlaced = true
    }
    const prev = events[i - 1]
    if (prev && minutes(t) - minutes(shortTime(prev.time)) > 60 && rows[rows.length - 1]?.kind !== 'now') {
      rows.push({ kind: 'free', until: t })
    }
    rows.push({ kind: 'event', task })
  })
  if (!nowPlaced && events.length > 0) rows.push({ kind: 'now' })
  return rows
})
function minutes(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

// ---------- Laden & automatisch speichern ----------
function parseJson<T>(text: string | null, fallback: T): T {
  if (!text) return fallback
  try {
    return JSON.parse(text) as T
  } catch {
    return fallback
  }
}

async function load() {
  ready = false
  loading.value = true
  error.value = ''
  try {
    const [plan, all] = await Promise.all([fetchDayPlan(props.date), fetchEntries()])
    entries.value = all
    mood.value = plan.mood
    note.value = plan.note ?? ''
    habits.value = parseJson<Record<string, number>>(plan.habits, {})
  } catch {
    error.value = 'Backend nicht erreichbar 😕 Es wacht vielleicht gerade auf, lade gleich nochmal.'
  } finally {
    loading.value = false
    saveState.value = 'idle'
    setTimeout(() => (ready = true))
  }
}

async function savePlan() {
  await saveDayPlan({
    planDate: props.date,
    mood: mood.value,
    note: note.value,
    habits: JSON.stringify(habits.value),
  })
  saveState.value = 'saved'
}

watch(
  [mood, note, habits],
  () => {
    if (!ready) return
    saveState.value = 'saving'
    clearTimeout(saveTimer)
    saveTimer = setTimeout(savePlan, 700)
  },
  { deep: true },
)
watch(() => props.date, load, { immediate: true })

// ---------- Aufgaben ----------
const newTask = ref('')
const newStar = ref(false)
const newEventTime = ref('')
const newEventName = ref('')

// "14:00 Zahnarzt" oder "9.30 Uni" → Uhrzeit + Name
function parseInput(text: string): { name: string; time: string | null } {
  const match = text.trim().match(/^(\d{1,2})[:.](\d{2})\s+(.+)$/)
  if (match) {
    return { time: `${match[1]!.padStart(2, '0')}:${match[2]}`, name: match[3]!.trim() }
  }
  return { time: null, name: text.trim() }
}

function flash(message: string) {
  hint.value = message
  setTimeout(() => (hint.value = ''), 3000)
}

async function add(name: string, time: string | null, starred: boolean) {
  if (name === '') return
  if (starred && top3.value.length >= 3) {
    flash('Es gibt nur 3 Top-Aufgaben ✦ entferne erst einen Stern')
    starred = false
  }
  const saved = await createEntry({
    name,
    done: false,
    dueDate: props.date,
    priority: starred ? 'HIGH' : 'MEDIUM',
    time,
    starred,
  })
  entries.value.push(saved)
}

async function addTask() {
  const { name, time } = parseInput(newTask.value)
  await add(name, time, newStar.value)
  newTask.value = ''
  newStar.value = false
}

async function addEvent() {
  await add(newEventName.value.trim(), newEventTime.value || null, false)
  newEventName.value = ''
  newEventTime.value = ''
}

async function change(task: Entry, changes: Partial<Entry>) {
  const saved = await updateEntry({ ...task, ...changes })
  const i = entries.value.findIndex((e) => e.id === saved.id)
  if (i !== -1) entries.value[i] = saved
}

function toggleDone(task: Entry) {
  change(task, { done: !task.done })
}

function toggleStar(task: Entry) {
  if (!task.starred && top3.value.length >= 3) {
    flash('Es gibt nur 3 Top-Aufgaben ✦ entferne erst einen Stern')
    return
  }
  change(task, { starred: !task.starred, priority: task.starred ? 'MEDIUM' : 'HIGH' })
}

function moveTo(task: Entry, date: string) {
  change(task, { dueDate: date })
}

async function remove(task: Entry) {
  await deleteEntry(task.id)
  entries.value = entries.value.filter((e) => e.id !== task.id)
}

// ---------- Stimmung & Gewohnheiten ----------
function setMood(m: string) {
  mood.value = mood.value === m ? null : m
}

function setHabit(key: string, index: number) {
  const current = habits.value[key] ?? 0
  habits.value = { ...habits.value, [key]: current === index + 1 ? index : index + 1 }
}
</script>

<template>
  <section class="book" :style="{ '--acc': theme.accent, '--acc-soft': theme.accentSoft }">
    <!-- ================= LINKE SEITE ================= -->
    <div class="page left">
      <div class="checker"></div>

      <div class="nav">
        <button class="rbtn" @click="emit('calendar')">‹ Kalender</button>
        <div class="nav-right">
          <button v-if="!isToday" class="rbtn acc" @click="emit('change', today)">HEUTE</button>
          <button class="rbtn" title="Vorheriger Tag" @click="emit('change', shiftDays(date, -1))">‹</button>
          <button class="rbtn" title="Nächster Tag" @click="emit('change', shiftDays(date, 1))">›</button>
        </div>
      </div>

      <header class="head">
        <h2 class="weekday">{{ weekdayName.toUpperCase() }}</h2>
        <div class="subline">
          <span>{{ dateLine }}</span>
          <span class="letters">
            <span v-for="(l, i) in WEEK_LETTERS" :key="i" :class="{ on: i === weekdayIndex }">{{ l }}</span>
          </span>
        </div>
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
          <span class="save-state">
            <template v-if="saveState === 'saving'">speichert …</template>
            <template v-else-if="saveState === 'saved'">gespeichert ✓</template>
          </span>
        </div>
      </header>

      <p v-if="loading" class="info">Lade deinen Tag … 🐌</p>
      <p v-else-if="error" class="info error">{{ error }}</p>

      <template v-else>
        <p v-if="hint" class="hint">{{ hint }}</p>

        <!-- Top 3 -->
        <h3 class="label acc">★ TOP 3</h3>
        <div class="top3">
          <div v-for="(t, i) in top3" :key="t.id" :class="['card', { done: t.done }]">
            <span class="num">{{ i + 1 }}</span>
            <span class="text">{{ t.name }}</span>
            <span v-if="t.time" class="time">{{ shortTime(t.time) }}</span>
            <button class="icon" title="Stern entfernen" @click="toggleStar(t)">★</button>
            <button class="box" :title="t.done ? 'nicht erledigt' : 'erledigt'" @click="toggleDone(t)">
              {{ t.done ? '✓' : '' }}
            </button>
          </div>
          <p v-if="top3.length === 0" class="empty">markiere bis zu 3 Aufgaben mit ☆ – sie landen dann hier</p>
        </div>

        <!-- Weitere Aufgaben -->
        <h3 class="label">AUFGABEN</h3>
        <ul class="tasks">
          <li v-for="t in others" :key="t.id" :class="['task', { done: t.done }]">
            <button class="sig" :title="t.done ? 'nicht erledigt' : 'erledigt'" @click="toggleDone(t)">
              {{ t.done ? '×' : '•' }}
            </button>
            <span class="text">{{ t.name }}</span>
            <span v-if="t.time" class="time">{{ shortTime(t.time) }}</span>
            <span class="actions">
              <button class="icon" title="zu den Top 3" @click="toggleStar(t)">☆</button>
              <button class="icon small" title="auf morgen verschieben" @click="moveTo(t, shiftDays(date, 1))">› morgen</button>
              <button class="icon" title="löschen" @click="remove(t)">🗑</button>
            </span>
          </li>
        </ul>
        <form class="add" @submit.prevent="addTask">
          <input v-model="newTask" class="add-input" placeholder="+ neue Aufgabe … („14:00 Zahnarzt“)" />
          <button type="button" :class="['rbtn', 'star', { on: newStar }]" title="Top 3" @click="newStar = !newStar">
            {{ newStar ? '★' : '☆' }}
          </button>
          <button type="submit" class="rbtn">+</button>
        </form>
        <p class="key">• OFFEN × ERLEDIGT ☆ TOP 3 · tippe auf • zum Abhaken</p>

        <!-- Von gestern übrig -->
        <template v-if="leftovers.length">
          <h3 class="label">VON GESTERN ÜBRIG · {{ leftovers.length }}</h3>
          <div class="coupon">
            <div v-for="t in leftovers.slice(0, 6)" :key="t.id" class="left-row">
              <span class="text">• {{ t.name }}</span>
              <span class="since">{{ since(t) }}</span>
              <button class="pill" @click="moveTo(t, today)">HEUTE</button>
              <button class="pill" @click="moveTo(t, shiftDays(today, 1))">MORGEN</button>
              <button class="pill" title="erledigt" @click="toggleDone(t)">✓</button>
              <button class="pill" title="löschen" @click="remove(t)">×</button>
            </div>
            <p v-if="leftovers.length > 6" class="since">… und {{ leftovers.length - 6 }} weitere unter „Alle Aufgaben“</p>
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
        <template v-for="(row, i) in timeline" :key="i">
          <div v-if="row.kind === 'event'" :class="['event', { hi: row.task.starred, done: row.task.done }]">
            <b>{{ shortTime(row.task.time) }}</b>
            <span>{{ row.task.name }}</span>
          </div>
          <div v-else-if="row.kind === 'free'" class="free">frei bis {{ row.until }}</div>
          <div v-else class="now"><span>JETZT {{ nowTime }}</span></div>
        </template>
        <p v-if="timeline.length === 0" class="empty">noch keine Termine – gib einer Aufgabe eine Uhrzeit</p>
      </div>
      <form class="add" @submit.prevent="addEvent">
        <input v-model="newEventTime" type="time" class="time-input" />
        <input v-model="newEventName" class="add-input" placeholder="+ Termin …" />
        <button type="submit" class="rbtn">+</button>
      </form>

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
              @click="setHabit(h.key, n - 1)"
            ></button>
          </span>
        </template>
      </div>

      <!-- Notizen -->
      <h3 class="label">NOTIZEN</h3>
      <textarea v-model="note" class="note" placeholder="Gedanken, Ideen, Dankbarkeit …"></textarea>

      <!-- Stempel -->
      <div v-if="dayTasks.length" class="stamp">
        <div>
          <b>{{ doneCount }}/{{ dayTasks.length }}</b>
          ERLEDIGT
          <template v-if="streak > 0"><br />★ {{ streak }} {{ streak === 1 ? 'TAG' : 'TAGE' }} ★</template>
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
  position: relative;
}
.page {
  position: relative;
  padding: 0 30px 28px;
  min-height: 760px;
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
.nav {
  display: flex;
  justify-content: space-between;
  gap: 6px;
}
.nav-right {
  display: flex;
  gap: 6px;
}
.weekday {
  margin: 14px 0 0;
  font: 400 clamp(40px, 6.5vw, 64px) / 0.95 'Bagel Fat One', cursive;
  color: var(--paper);
  -webkit-text-stroke: 3px var(--ink);
  paint-order: stroke fill;
  text-shadow: 5px 5px 0 var(--acc);
  overflow-wrap: anywhere;
}
.subline {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
  font: 700 12px 'Space Mono', monospace;
  letter-spacing: 0.08em;
}
.letters span {
  padding: 0 3px;
}
.letters .on {
  background: var(--ink);
  color: var(--paper);
}
.mood {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 12px;
}
.mini-label {
  font: 700 11px 'Space Mono', monospace;
  margin-right: 2px;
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
.save-state {
  margin-left: auto;
  font: 11px 'Space Mono', monospace;
  opacity: 0.6;
}

/* ---------- Abschnitte ---------- */
.label {
  margin: 20px 0 10px;
}
.info {
  text-align: center;
  font: 700 22px 'Caveat', cursive;
  padding: 30px 0;
}
.info.error {
  color: var(--acc);
}
.hint {
  margin: 12px 0 0;
  padding: 4px 10px;
  border: 2px solid var(--acc);
  color: var(--acc);
  font: 700 12px 'Space Mono', monospace;
}
.empty {
  margin: 0;
  font: 700 19px 'Caveat', cursive;
  opacity: 0.5;
}
.text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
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
  opacity: 0.55;
}
.icon:hover {
  opacity: 1;
}
.icon.small {
  font-size: 11px;
}

/* Top 3 */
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
.card .num {
  font: 400 22px 'Bagel Fat One', cursive;
  color: var(--acc);
  -webkit-text-stroke: 1.5px var(--ink);
  paint-order: stroke fill;
  width: 20px;
}
.card .icon {
  color: var(--acc);
  opacity: 1;
}
.box {
  width: 22px;
  height: 22px;
  border: 2.5px solid var(--ink);
  background: transparent;
  font: 700 14px 'Space Mono', monospace;
  cursor: pointer;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  padding: 0;
}
.card.done .box {
  background: var(--ink);
  color: var(--paper);
}
.card.done .text,
.task.done .text,
.event.done span {
  text-decoration: line-through;
  text-decoration-color: var(--acc);
  text-decoration-thickness: 2.5px;
  opacity: 0.55;
}

/* Aufgaben */
.tasks {
  list-style: none;
  margin: 0;
  padding: 0;
}
.task {
  display: flex;
  align-items: baseline;
  gap: 8px;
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
.actions {
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.15s;
}
.task:hover .actions,
.task:focus-within .actions {
  opacity: 1;
}
@media (hover: none) {
  .actions {
    opacity: 1;
  }
}

/* Eingabe */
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
  color: inherit;
}
.add-input::placeholder {
  color: var(--ink);
  opacity: 0.4;
}
.rbtn.star {
  color: var(--acc);
}
.rbtn.star.on {
  background: var(--acc);
  color: var(--paper);
}
.time-input {
  font: 700 12px 'Space Mono', monospace;
  border: 2px solid var(--ink);
  background: #fffcf4;
  padding: 2px 4px;
}
.key {
  margin: 8px 0 0;
  font: 10px 'Space Mono', monospace;
  opacity: 0.6;
}

/* Von gestern übrig */
.coupon {
  position: relative;
  border: 2.5px dashed var(--ink);
  padding: 8px 10px;
}
.coupon::before {
  content: '✂';
  position: absolute;
  top: -13px;
  left: 14px;
  background: var(--paper);
  padding: 0 4px;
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
.pill:hover {
  background: var(--ink);
  color: var(--paper);
}

/* Zeitplan */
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
.free {
  font: 700 18px 'Caveat', cursive;
  opacity: 0.5;
}
.now {
  position: relative;
  border-top: 3px solid var(--acc);
  margin: 14px 0 8px;
}
.now span {
  position: absolute;
  right: 0;
  top: -18px;
  font: 700 11px 'Space Mono', monospace;
  color: var(--acc);
}

/* Gewohnheiten */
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

/* Notizen */
.note {
  width: 100%;
  min-height: 140px;
  resize: vertical;
  border: none;
  outline: none;
  background: repeating-linear-gradient(transparent 0 29px, rgba(31, 27, 23, 0.3) 29px 30px);
  font: 700 22px / 30px 'Caveat', cursive;
  color: inherit;
  padding: 0 2px;
}
.note::placeholder {
  color: var(--ink);
  opacity: 0.35;
}

/* Stempel */
.stamp {
  position: absolute;
  right: 26px;
  bottom: 24px;
  width: 116px;
  height: 116px;
  border: 3px solid var(--acc);
  border-radius: 50%;
  display: grid;
  place-items: center;
  text-align: center;
  color: var(--acc);
  font: 700 11px / 1.3 'Space Mono', monospace;
  transform: rotate(-12deg);
  opacity: 0.85;
  pointer-events: none;
}
.stamp b {
  display: block;
  font: 400 24px 'Bagel Fat One', cursive;
}

/* ---------- Handy: Seiten untereinander ---------- */
@media (max-width: 760px) {
  .book {
    grid-template-columns: minmax(0, 1fr);
    box-shadow: 5px 5px 0 var(--ink);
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

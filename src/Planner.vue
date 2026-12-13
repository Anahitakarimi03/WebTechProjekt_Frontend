<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'

type Priority = 'LOW' | 'MEDIUM' | 'HIGH'
type Filter = 'ALL' | 'OPEN' | 'DONE'
type SortBy = 'DATE' | 'PRIORITY'

interface Entry {
  id: number
  name: string
  done: boolean
  dueDate: string | null
  priority: Priority
}

const baseUrl = import.meta.env.VITE_BACKEND_BASE_URL

const entries = ref<Entry[]>([])
const loading = ref(true)
const error = ref('')

// Formular für neue Einträge
const nameField = ref('')
const dueDateField = ref('')
const priorityField = ref<Priority>('MEDIUM')

// Filter & Sortierung
const filter = ref<Filter>('ALL')
const sortBy = ref<SortBy>('DATE')

// Bearbeiten
const editId = ref<number | null>(null)
const editName = ref('')
const editDate = ref('')
const editPriority = ref<Priority>('MEDIUM')

const priorityRank: Record<Priority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 }
const priorityLabel: Record<Priority, string> = { HIGH: 'Hoch', MEDIUM: 'Mittel', LOW: 'Niedrig' }

function localToday(): string {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}
const today = localToday()

function isOverdue(entry: Entry): boolean {
  return !entry.done && entry.dueDate !== null && entry.dueDate < today
}

function formatDate(date: string | null): string {
  if (!date) return 'kein Datum'
  const [y, m, d] = date.split('-')
  return `${d}.${m}.${y}`
}

function compareDates(a: string | null, b: string | null): number {
  if (a === b) return 0
  if (a === null) return 1
  if (b === null) return -1
  return a < b ? -1 : 1
}

const visibleEntries = computed(() => {
  const filtered = entries.value.filter((e) => {
    if (filter.value === 'OPEN') return !e.done
    if (filter.value === 'DONE') return e.done
    return true
  })
  return [...filtered].sort((a, b) => {
    if (sortBy.value === 'PRIORITY') {
      const diff = priorityRank[a.priority] - priorityRank[b.priority]
      if (diff !== 0) return diff
    }
    return compareDates(a.dueDate, b.dueDate)
  })
})

const openCount = computed(() => entries.value.filter((e) => !e.done).length)
const doneCount = computed(() => entries.value.filter((e) => e.done).length)
const overdueCount = computed(() => entries.value.filter(isOverdue).length)

async function loadEntries() {
  try {
    const response = await fetch(`${baseUrl}/`)
    if (!response.ok) throw new Error(String(response.status))
    entries.value = await response.json()
    error.value = ''
  } catch {
    error.value = 'Backend nicht erreichbar 😕 Es wacht vielleicht gerade auf, lade gleich nochmal.'
  } finally {
    loading.value = false
  }
}

async function saveEntry() {
  if (nameField.value.trim() === '') return

  const data = {
    name: nameField.value.trim(),
    done: false,
    dueDate: dueDateField.value || null,
    priority: priorityField.value,
  }

  const response = await fetch(`${baseUrl}/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  const saved: Entry = await response.json()
  entries.value.push(saved)

  nameField.value = ''
  dueDateField.value = ''
  priorityField.value = 'MEDIUM'
}

async function updateEntry(changed: Entry) {
  const response = await fetch(`${baseUrl}/${changed.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changed),
  })
  if (!response.ok) return
  const saved: Entry = await response.json()
  const index = entries.value.findIndex((e) => e.id === saved.id)
  if (index !== -1) entries.value[index] = saved
}

async function toggleDone(entry: Entry) {
  await updateEntry({ ...entry, done: !entry.done })
}

async function deleteEntry(entry: Entry) {
  const response = await fetch(`${baseUrl}/${entry.id}`, { method: 'DELETE' })
  if (response.ok) {
    entries.value = entries.value.filter((e) => e.id !== entry.id)
  }
}

function startEdit(entry: Entry) {
  editId.value = entry.id
  editName.value = entry.name
  editDate.value = entry.dueDate ?? ''
  editPriority.value = entry.priority
}

function cancelEdit() {
  editId.value = null
}

async function saveEdit(entry: Entry) {
  if (editName.value.trim() === '') return
  await updateEntry({
    ...entry,
    name: editName.value.trim(),
    dueDate: editDate.value || null,
    priority: editPriority.value,
  })
  editId.value = null
}

onMounted(loadEntries)
</script>

<template>
  <section class="card card-sheet">
    <!-- Neue Aufgabe -->
    <form class="add-form" @submit.prevent="saveEntry">
      <input v-model="nameField" class="add-name" placeholder="Was steht an? ✏️" />
      <input v-model="dueDateField" type="date" />
      <select v-model="priorityField">
        <option value="HIGH">🔥 Hoch</option>
        <option value="MEDIUM">🌼 Mittel</option>
        <option value="LOW">🌱 Niedrig</option>
      </select>
      <button type="submit" class="btn-add">Hinzufügen</button>
    </form>

    <!-- Zähler -->
    <div class="stats">
      <span class="stat stat-open">{{ openCount }} offen</span>
      <span class="stat stat-done">{{ doneCount }} erledigt</span>
      <span v-if="overdueCount > 0" class="stat stat-overdue">{{ overdueCount }} überfällig</span>
    </div>

    <!-- Filter & Sortierung -->
    <div class="toolbar">
      <div class="chips">
        <button :class="{ active: filter === 'ALL' }" @click="filter = 'ALL'">Alle</button>
        <button :class="{ active: filter === 'OPEN' }" @click="filter = 'OPEN'">Offen</button>
        <button :class="{ active: filter === 'DONE' }" @click="filter = 'DONE'">Erledigt</button>
      </div>
      <label class="sort">
        Sortieren:
        <select v-model="sortBy">
          <option value="DATE">📅 Datum</option>
          <option value="PRIORITY">⭐ Priorität</option>
        </select>
      </label>
    </div>

    <p v-if="loading" class="info">Lade deine Aufgaben … 🐌</p>
    <p v-else-if="error" class="info error">{{ error }}</p>
    <p v-else-if="visibleEntries.length === 0" class="info">Nichts zu tun – genieß den Tag! ☀️</p>

    <!-- Liste -->
    <ul class="list">
      <li
        v-for="entry in visibleEntries"
        :key="entry.id"
        :class="['item', 'prio-' + entry.priority.toLowerCase(), { done: entry.done, overdue: isOverdue(entry) }]"
      >
        <!-- Bearbeiten-Modus -->
        <template v-if="editId === entry.id">
          <input v-model="editName" class="edit-name" @keyup.enter="saveEdit(entry)" @keyup.esc="cancelEdit" />
          <input v-model="editDate" type="date" />
          <select v-model="editPriority">
            <option value="HIGH">🔥 Hoch</option>
            <option value="MEDIUM">🌼 Mittel</option>
            <option value="LOW">🌱 Niedrig</option>
          </select>
          <button class="icon-btn" title="Speichern" @click="saveEdit(entry)">✅</button>
          <button class="icon-btn" title="Abbrechen" @click="cancelEdit">↩️</button>
        </template>

        <!-- Normale Ansicht -->
        <template v-else>
          <input type="checkbox" class="check" :checked="entry.done" @change="toggleDone(entry)" />
          <div class="text">
            <span class="name">{{ entry.name }}</span>
            <span class="date">
              {{ isOverdue(entry) ? '⏰ überfällig seit' : '📅' }} {{ formatDate(entry.dueDate) }}
            </span>
          </div>
          <span class="badge">{{ priorityLabel[entry.priority] }}</span>
          <button class="icon-btn" title="Bearbeiten" @click="startEdit(entry)">✏️</button>
          <button class="icon-btn" title="Löschen" @click="deleteEntry(entry)">🗑️</button>
        </template>
      </li>
    </ul>
  </section>
</template>

<style scoped>
/* Retro-Look: Papier, schwarze Linien, harte Schatten */
.card {
  color: var(--ink);
  padding: 24px;
  border: 3px solid var(--ink);
  box-shadow: 8px 8px 0 var(--ink);
}

input,
select,
button {
  font: inherit;
  color: inherit;
}

input,
select {
  border: 2.5px solid var(--ink);
  padding: 8px 10px;
  background: #fbf8f2;
  outline: none;
}
input:focus,
select:focus {
  box-shadow: 3px 3px 0 var(--ink);
}

/* Formular */
.add-form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.add-name {
  flex: 1;
  min-width: 180px;
}
.btn-add {
  font: 700 13px 'Space Mono', monospace;
  border: 2.5px solid var(--ink);
  background: var(--ink);
  color: #fbf8f2;
  padding: 8px 16px;
  cursor: pointer;
  box-shadow: 3px 3px 0 #a3262a;
}
.btn-add:active {
  transform: translate(3px, 3px);
  box-shadow: none;
}

/* Zähler */
.stats {
  display: flex;
  gap: 8px;
  margin: 18px 0 10px;
  flex-wrap: wrap;
}
.stat {
  font: 700 12px 'Space Mono', monospace;
  padding: 2px 8px;
  border: 2px solid var(--ink);
}
.stat-open { background: #d3dfef; }
.stat-done { background: #dcebd6; }
.stat-overdue { background: #f2d2d2; color: #7b1e24; }

/* Toolbar */
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}
.chips {
  display: flex;
  gap: 6px;
}
.chips button {
  font: 700 12px 'Space Mono', monospace;
  border: 2px solid var(--ink);
  background: #fbf8f2;
  padding: 4px 10px;
  cursor: pointer;
}
.chips button.active {
  background: var(--ink);
  color: #fbf8f2;
}
.sort {
  font: 700 12px 'Space Mono', monospace;
  display: flex;
  align-items: center;
  gap: 6px;
}

.info {
  text-align: center;
  font: 700 22px 'Caveat', cursive;
  padding: 16px 0;
}
.info.error {
  color: #9b2530;
}

/* Liste */
.list {
  list-style: none;
  padding: 0;
  margin: 0;
  border-top: 2.5px solid var(--ink);
}
.item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 6px;
  border-bottom: 2px dashed #2b262066;
  border-left: 6px solid transparent;
}
.prio-high { border-left-color: #9b2530; }
.prio-medium { border-left-color: #e0a43a; }
.prio-low { border-left-color: #6b7b3a; }

.item.overdue {
  background: #f2d2d266;
}
.item.done {
  opacity: 0.5;
}
.item.done .name {
  text-decoration: line-through;
}

.check {
  width: 20px;
  height: 20px;
  accent-color: var(--ink);
  cursor: pointer;
}
.text {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.name {
  font: 700 22px / 1 'Caveat', cursive;
}
.date {
  font: 12px 'Space Mono', monospace;
  opacity: 0.75;
}
.overdue .date {
  color: #9b2530;
  font-weight: 700;
  opacity: 1;
}
.edit-name {
  flex: 1;
}

.badge {
  font: 700 11px 'Space Mono', monospace;
  padding: 1px 6px;
  border: 2px solid var(--ink);
}
.prio-high .badge { background: #f2d2d2; }
.prio-medium .badge { background: #f6e3bd; }
.prio-low .badge { background: #dcebd6; }

.icon-btn {
  border: none;
  background: transparent;
  font-size: 1.1em;
  cursor: pointer;
  padding: 4px;
  opacity: 0.55;
}
.icon-btn:hover {
  opacity: 1;
}

@media (max-width: 600px) {
  .card {
    padding: 14px;
  }
  .item {
    flex-wrap: wrap;
  }
}
</style>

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
  <section class="card-sheet box-card">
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
.card-sheet {
  --ground: var(--pink);
  --arc1: var(--red);
  --arc2: var(--orange);
  --arc3: var(--mint);
}
input,
select {
  box-sizing: border-box;
  min-height: 44px;
  padding: 6px 14px;
  border: 3px solid var(--ink);
  border-radius: 999px;
  background: #fff;
}

/* Formular */
.add-form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.add-name {
  flex: 1 1 200px;
  min-width: 0;
}
.btn-add {
  min-height: 44px;
  padding: 6px 20px;
  border: 3px solid var(--ink);
  border-radius: 999px;
  background: var(--orange);
  font-weight: 900;
}
.btn-add:hover {
  background: var(--mint);
}

/* Zähler */
.stats,
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.stats {
  margin: 20px 0 14px;
}
.stat {
  padding: 4px 14px;
  border: 3px solid var(--ink);
  border-radius: 999px;
  font-weight: 900;
}
.stat-open { background: var(--mint); }
.stat-done { background: #fff; }
.stat-overdue { background: var(--red); }

/* Filter & Sortierung */
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
}
.chips button {
  min-height: 44px;
  padding: 5px 16px;
  border: 3px solid var(--ink);
  border-radius: 999px;
  background: #fff;
  font-weight: 900;
}
.chips button.active {
  background: var(--ink);
  color: #fff;
}
.sort {
  display: flex;
  align-items: center;
  gap: 8px;
}
.info {
  text-align: center;
  padding: 16px 0;
}

/* Liste */
.list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.item {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
  padding: 10px 14px;
  border: 3px solid var(--ink);
  border-radius: 18px;
  background: #fff;
}
.item.overdue {
  background: #fde3da;
}
.item.done {
  background: #ece6e6;
}
.item.done .name {
  text-decoration: line-through;
}
.check {
  flex: none;
  width: 24px;
  min-height: 24px;
  height: 24px;
  accent-color: var(--teal);
}
.text {
  flex: 1 1 140px;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.name {
  font-size: 19px;
  font-weight: 900;
  overflow-wrap: anywhere;
}
.date {
  font-size: 15px;
}
.edit-name {
  flex: 1 1 160px;
  min-width: 0;
}
.badge {
  padding: 2px 12px;
  border: 3px solid var(--ink);
  border-radius: 999px;
  font-size: 15px;
  font-weight: 900;
}
.prio-high .badge { background: var(--red); }
.prio-medium .badge { background: var(--orange); }
.prio-low .badge { background: var(--mint); }
.icon-btn {
  min-width: 40px;
  min-height: 40px;
  padding: 4px;
  border: none;
  background: transparent;
}

@media (max-width: 600px) {
  .item {
    flex-wrap: wrap;
  }
}
</style>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

type Priority = 'LOW' | 'MEDIUM' | 'HIGH'

interface Entry {
  id: number
  name: string
  done: boolean
  dueDate: string
  priority: Priority
}

const baseUrl = import.meta.env.VITE_BACKEND_BASE_URL

const entries = ref<Entry[]>([])

// Formularfelder für einen neuen Eintrag
const nameField = ref('')
const dueDateField = ref('')
const priorityField = ref<Priority>('MEDIUM')

async function loadEntries() {
  const response = await fetch(`${baseUrl}/`)
  entries.value = await response.json()
}

async function saveEntry() {
  if (nameField.value.trim() === '') return

  const data = {
    name: nameField.value,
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

onMounted(loadEntries)
</script>

<template>
  <form class="form" @submit.prevent="saveEntry">
    <input v-model="nameField" placeholder="Neue Aufgabe" />
    <input v-model="dueDateField" type="date" />
    <select v-model="priorityField">
      <option value="LOW">LOW</option>
      <option value="MEDIUM">MEDIUM</option>
      <option value="HIGH">HIGH</option>
    </select>
    <button type="submit">Speichern</button>
  </form>

  <ul class="list">
    <li v-for="entry in entries" :key="entry.id" :class="{ done: entry.done }">
      <input type="checkbox" v-model="entry.done" />
      <span class="name">{{ entry.name }}</span>
      <span class="date">fällig: {{ entry.dueDate }}</span>
      <span class="prio" :class="entry.priority.toLowerCase()">{{ entry.priority }}</span>
    </li>
  </ul>
</template>

<style scoped>
.form { display: flex; gap: 8px; margin-bottom: 16px; }
.form input:first-child { flex: 1; }
.list { list-style: none; padding: 0; }
li { display: flex; gap: 12px; align-items: center; padding: 8px 0; border-bottom: 1px solid #ddd; }
.name { flex: 1; }
.done .name { text-decoration: line-through; opacity: 0.5; }
.date { font-size: 0.9em; color: #666; }
.prio { font-size: 0.8em; padding: 2px 8px; border-radius: 4px; color: white; }
.high { background: #d9534f; }
.medium { background: #f0ad4e; }
.low { background: #5cb85c; }
</style>

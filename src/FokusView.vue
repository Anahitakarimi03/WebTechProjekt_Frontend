<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { fetchEntries, todayIso, updateEntry, type Entry } from './api'
import {
  formatTime,
  pauseTimer,
  resetTimer,
  ROUND_SECONDS,
  rounds,
  running,
  secondsLeft,
  startTimer,
} from './timer'

const tasks = ref<Entry[]>([])
const selectedId = ref<number | null>(null)
const error = ref('')

const selectedTask = computed(() => tasks.value.find((t) => t.id === selectedId.value))
const angle = computed(() => (secondsLeft.value / ROUND_SECONDS) * 360)

const status = computed(() => {
  if (secondsLeft.value === 0) return 'Geschafft! Mach kurz Pause.'
  if (running.value) return 'Du schaffst das!'
  return secondsLeft.value === ROUND_SECONDS ? 'Bereit?' : 'Pausiert'
})

// offene Aufgaben von heute und früher, Top 3 zuerst
async function loadTasks() {
  try {
    const entries = await fetchEntries()
    tasks.value = entries
      .filter((e) => !e.done && e.dueDate !== null && e.dueDate <= todayIso())
      .sort((a, b) => Number(b.starred) - Number(a.starred))
    selectedId.value = tasks.value[0]?.id ?? null
  } catch {
    error.value = 'Aufgaben gerade nicht erreichbar. Der Timer läuft trotzdem.'
  }
}

async function finishTask(task: Entry) {
  try {
    await updateEntry({ ...task, done: true })
    tasks.value = tasks.value.filter((t) => t.id !== task.id)
    selectedId.value = tasks.value[0]?.id ?? null
  } catch {
    error.value = 'Das Abhaken hat nicht geklappt, versuch es gleich nochmal.'
  }
}

onMounted(loadTasks)
</script>

<template>
  <section class="sheet fokus">
    <p class="intro">Jetzt nur das hier:</p>
    <h2 class="task-title">{{ selectedTask?.name ?? 'Eine Sache nach der anderen' }}</h2>

    <!-- Aufgabe auswählen und abhaken -->
    <div v-if="tasks.length > 0" class="row">
      <select v-model="selectedId" aria-label="Aufgabe auswählen" class="choice">
        <option v-for="t in tasks" :key="t.id" :value="t.id">{{ t.name }}</option>
      </select>
      <button v-if="selectedTask" class="rbtn" @click="finishTask(selectedTask)">✓ Erledigt</button>
    </div>
    <p v-if="error" class="error">{{ error }}</p>

    <!-- Uhr -->
    <div class="ring" :style="{ '--angle': angle + 'deg' }">
      <div class="face">
        <span class="time">{{ formatTime(secondsLeft) }}</span>
        <span>{{ status }}</span>
      </div>
    </div>

    <div class="row">
      <button v-if="running" class="rbtn big acc" @click="pauseTimer">Pause</button>
      <button v-else class="rbtn big acc" @click="startTimer">Start</button>
      <button class="rbtn big reset" @click="resetTimer">Zurücksetzen</button>
    </div>

    <p class="rounds">Runden heute: {{ rounds }}</p>
  </section>
</template>

<style scoped>
.fokus {
  --ground: var(--teal);
  --arc1: var(--red);
  --arc2: var(--orange);
  --arc3: var(--pink);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  color: #fff;
  text-align: center;
}
.intro,
.rounds {
  margin: 0;
  font-size: 19px;
}
.task-title {
  max-width: 560px;
  margin: -10px 0 0;
  font: 400 clamp(30px, 4.5vw, 50px) / 1.1 'Bagel Fat One', cursive;
  overflow-wrap: anywhere;
}
.row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  max-width: 100%;
}
.choice {
  box-sizing: border-box;
  max-width: min(320px, 100%);
  min-height: 44px;
  padding: 6px 14px;
  border: 3px solid var(--ink);
  border-radius: 999px;
  background: #fff;
  color: var(--ink);
}
.error {
  margin: 0;
  padding: 8px 16px;
  border: 3px solid var(--ink);
  border-radius: 16px;
  background: #fff;
  color: var(--ink);
}

/* Der orange Ring wird kleiner, je weniger Zeit übrig ist */
.ring {
  box-sizing: border-box;
  width: min(420px, 84vw);
  aspect-ratio: 1;
  padding: 26px;
  border: 5px solid var(--ink);
  border-radius: 50%;
  background: conic-gradient(var(--orange) var(--angle), var(--pink) 0);
  box-shadow: 10px 10px 0 var(--ink);
}
.face {
  box-sizing: border-box;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 5px solid var(--ink);
  border-radius: 50%;
  background: #fff;
  color: var(--ink);
}
.time {
  font: 400 clamp(56px, 16vw, 104px) / 1 'Bagel Fat One', cursive;
}
.big {
  min-height: 54px;
  margin-top: 8px;
  padding: 8px 28px;
  font-size: 19px;
}
.reset {
  background: var(--pink);
}
:focus-visible {
  outline-color: #fff;
}
</style>

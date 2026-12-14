<script setup lang="ts">
// Die Seiten selbst stehen in src/router/index.ts,
// hier wird nur der Kopf mit den Tabs angezeigt.
</script>

<template>
  <main class="page">
    <header class="header">
      <h1>My DailyPlanner <span class="spark">✦</span></h1>
      <nav class="tabs">
        <RouterLink to="/">Heute</RouterLink>
        <RouterLink to="/kalender">Kalender</RouterLink>
        <RouterLink to="/liste">Alle Aufgaben</RouterLink>
      </nav>
    </header>

    <!-- hier zeigt der Router die passende Seite an -->
    <RouterView />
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
.tabs a.router-link-exact-active {
  background: var(--ink);
  color: var(--paper);
}
</style>

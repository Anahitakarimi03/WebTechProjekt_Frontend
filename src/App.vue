<script setup lang="ts">
// Die Seiten selbst stehen in src/router/index.ts,
// hier wird nur der Kopf mit den Tabs angezeigt.
</script>

<template>
  <main class="page">
    <header class="header">
      <h1><img src="/blume.svg" alt="" class="logo" />On Track</h1>
      <nav class="tabs">
        <RouterLink to="/">Heute</RouterLink>
        <RouterLink to="/kalender">Kalender</RouterLink>
        <RouterLink to="/liste">Alle Aufgaben</RouterLink>
        <RouterLink to="/fokus">Fokus</RouterLink>
      </nav>
    </header>

    <!-- hier zeigt der Router die passende Seite an -->
    <RouterView />
  </main>
</template>

<!-- Gemeinsamer Retro-Stil für alle Seiten -->
<style>
:root {
  --ink: #3a1a1c;
  --teal: #17807e;
  --mint: #8fd0c4;
  --pink: #f7a1bd;
  --orange: #f79d5c;
  --red: #f26b45;
}
body {
  margin: 0;
  min-height: 100vh;
  background: var(--red);
  color: var(--ink);
  font: 700 17px 'Nunito', system-ui, sans-serif;
}
button,
input,
select,
textarea {
  font: inherit;
  color: inherit;
}
button {
  cursor: pointer;
}
:focus-visible {
  outline: 3px solid var(--teal);
  outline-offset: 2px;
}
/* Farbiger Hintergrund mit Bögen, jede Seite setzt ihre Farbe über --ground */
.book::before,
.sheet::before,
.card-sheet::before {
  content: '';
  position: fixed;
  inset: 0;
  z-index: -1;
  background: radial-gradient(
    circle at 100% 0,
    var(--arc1, var(--pink)) 0 14vw,
    var(--arc2, var(--orange)) 0 20vw,
    var(--arc3, var(--mint)) 0 26vw,
    var(--ground, var(--red)) 0
  );
}
/* Karte mit hartem Schatten */
.box-card {
  background: #fff;
  border: 4px solid var(--ink);
  border-radius: 28px;
  box-shadow: 8px 8px 0 var(--ink);
  padding: 22px 24px;
}
/* Überschrift in einer Karte */
.label {
  margin: 0 0 12px;
  font: 400 28px / 1.1 'Bagel Fat One', cursive;
}
/* Runder Knopf */
.rbtn {
  display: inline-block;
  box-sizing: border-box;
  min-width: 44px;
  min-height: 44px;
  padding: 7px 15px;
  border: 3px solid var(--ink);
  border-radius: 999px;
  background: #fff;
  color: var(--ink);
  font-weight: 900;
  text-align: center;
  text-decoration: none;
}
.rbtn:hover {
  background: var(--mint);
}
.rbtn.acc {
  background: var(--orange);
}
</style>

<style scoped>
.page {
  max-width: 1120px;
  margin: 0 auto;
  padding: 26px 16px 60px;
}
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  margin-bottom: 22px;
}
h1 {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0;
  font: 400 36px / 1 'Bagel Fat One', cursive;
}
.logo {
  display: block;
  width: 64px;
  height: 64px;
}
.tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.tabs a {
  text-decoration: none;
  color: var(--ink);
  font-weight: 900;
  padding: 9px 17px;
  background: #fff;
  border: 3px solid var(--ink);
  border-radius: 999px;
}
.tabs a.router-link-exact-active {
  background: var(--ink);
  color: #fff;
}
</style>

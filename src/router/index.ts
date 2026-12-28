import { createRouter, createWebHashHistory } from 'vue-router'
import DayView from '../DayView.vue'
import CalendarView from '../CalendarView.vue'
import FokusView from '../FokusView.vue'
import Planner from '../Planner.vue'
import { todayIso } from '../api'

// Hash-History (#/kalender) statt normaler History,
// damit ein Neuladen der Seite auf Render nicht zu "404 Not Found" führt.
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    // Startseite = Tagesplanung für heute
    { path: '/', component: DayView, props: () => ({ date: todayIso() }) },
    // Tagesplanung für ein bestimmtes Datum, z. B. /tag/2026-12-24
    { path: '/tag/:date', component: DayView, props: true },
    { path: '/kalender', component: CalendarView },
    { path: '/liste', component: Planner },
    { path: '/fokus', component: FokusView },
  ],
})

export default router

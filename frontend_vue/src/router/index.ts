import { createRouter, createWebHistory } from 'vue-router'
import { useAppStore } from '../stores/app'
import ConsoleLayout from '../layouts/ConsoleLayout.vue'
import AuthView from '../views/AuthView.vue'
import HomeView from '../views/HomeView.vue'
import DashboardView from '../views/DashboardView.vue'
import AnalyticsView from '../views/AnalyticsView.vue'
import ActivityView from '../views/ActivityView.vue'
import LiveView from '../views/LiveView.vue'
import LiveSessionDetailsView from '../views/LiveSessionDetailsView.vue'
import SessionsView from '../views/SessionsView.vue'
import FunnelsView from '../views/FunnelsView.vue'
import ErrorsView from '../views/ErrorsView.vue'
import UsageView from '../views/UsageView.vue'
import MonitorsView from '../views/MonitorsView.vue'
import ExportView from '../views/ExportView.vue'
import InstructionsView from '../views/InstructionsView.vue'
import SettingsView from '../views/SettingsView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/auth', component: AuthView },
    { path: '/auth/register', component: AuthView },
    {
      path: '/',
      component: ConsoleLayout,
      meta: { requiresAuth: true },
      children: [
        { path: '', component: HomeView },
        { path: 'analytics', component: AnalyticsView },
        { path: 'activity', component: ActivityView },
        { path: 'usage', component: UsageView },
        { path: 'monitors', component: MonitorsView },
        { path: ':id', component: DashboardView },
        { path: ':id/analytics', component: AnalyticsView },
        { path: ':id/activity', component: ActivityView },
        { path: ':id/live', component: LiveView },
        { path: ':id/live/:sessionId', component: LiveSessionDetailsView },
        { path: ':id/sessions', component: SessionsView },
        { path: ':id/funnels', component: FunnelsView },
        { path: ':id/errors', component: ErrorsView },
        { path: ':id/usage', component: UsageView },
        { path: ':id/monitors', component: MonitorsView },
        { path: ':id/export', component: ExportView },
        { path: ':id/instructions', component: InstructionsView },
        { path: ':id/settings', component: SettingsView },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (to) => {
  const store = useAppStore()
  if (store.loadingAuth) {
    await store.loadSession()
  }
  if (to.meta.requiresAuth && !store.user) {
    return '/auth'
  }
  if (to.path.startsWith('/auth') && store.user) {
    return '/'
  }
  return true
})

export default router

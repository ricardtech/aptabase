import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { apiFetch } from '../lib/api'

export interface UserAccount {
  id: string
  name: string
  email: string
  lockReason?: string | null
}

export interface AppItem {
  id: string
  name: string
  iconPath?: string | null
  appKey: string
  category?: string | null
  hasOwnership: boolean
  hasEvents: boolean
  lockReason?: string | null
}

export const useAppStore = defineStore('app', () => {
  const user = ref<UserAccount | null>(null)
  const apps = ref<AppItem[]>([])
  const selectedAppId = ref<string>('')
  const version = ref<string>('v3.1.5')
  const loadingAuth = ref(true)
  const theme = ref<'dark' | 'light'>(
    (localStorage.getItem('aptabase-theme') as 'dark' | 'light') || 'dark',
  )

  function applyTheme(t: 'dark' | 'light') {
    theme.value = t
    localStorage.setItem('aptabase-theme', t)
    document.documentElement.setAttribute('data-theme', t)
  }

  function toggleTheme() {
    applyTheme(theme.value === 'dark' ? 'light' : 'dark')
  }

  applyTheme(theme.value)

  const selectedApp = computed(
    () => apps.value.find((a) => a.id === selectedAppId.value) ?? apps.value[0] ?? null,
  )

  async function loadSession() {
    loadingAuth.value = true
    try {
      user.value = await apiFetch<UserAccount>('/api/_auth/me')
      await loadApps()
      const ver = await apiFetch<{ version: string }>('/api/version').catch(() => ({ version: 'v3.1.5' }))
      version.value = ver.version
    } catch {
      user.value = null
      apps.value = []
    } finally {
      loadingAuth.value = false
    }
  }

  async function loadApps() {
    apps.value = await apiFetch<AppItem[]>('/api/_apps')
    if (!selectedAppId.value && apps.value.length > 0) {
      selectedAppId.value = apps.value[0].id
    }
  }

  async function createApp(name: string, category = 'web') {
    const app = await apiFetch<AppItem>('/api/_apps', {
      method: 'POST',
      body: JSON.stringify({ name, category }),
    })
    apps.value.push(app)
    selectedAppId.value = app.id
    return app
  }

  async function logout() {
    await fetch('/api/_auth/signout', { method: 'POST', credentials: 'include' })
    user.value = null
    apps.value = []
  }

  return {
    user,
    apps,
    selectedAppId,
    selectedApp,
    version,
    loadingAuth,
    theme,
    toggleTheme,
    loadSession,
    loadApps,
    createApp,
    logout,
  }
})

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter, RouterLink, RouterView } from 'vue-router'
import { useAppStore } from '../stores/app'
import { useAutoRefresh } from '../lib/useAutoRefresh'
import { CATEGORY_META, groupAppsByCategory } from '../lib/app-categories'
import {
  LayoutGrid,
  BarChart3,
  Activity,
  Gauge,
  Bell,
  Radio,
  Users,
  Filter,
  AlertTriangle,
  Download,
  Code2,
  Settings,
  Sun,
  Moon,
  LogOut,
  Plus,
  ChevronsUpDown,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-vue-next'

const store = useAppStore()
const route = useRoute()
const router = useRouter()
const mobileOpen = ref(false)
const sidebarCollapsed = ref(localStorage.getItem('aptabase_sidebar_collapsed') === '1')
function toggleSidebar() {
  sidebarCollapsed.value = !sidebarCollapsed.value
  localStorage.setItem('aptabase_sidebar_collapsed', sidebarCollapsed.value ? '1' : '0')
}
const selectorOpen = ref(false)
const mobileSelectorOpen = ref(false)
const pendingAppSub = ref<string | null>(null)
const pendingAppLabel = ref('')
const showNewApp = ref(false)
const newAppName = ref('')
const newAppCategory = ref<'android' | 'web' | 'server'>('android')
const creatingApp = ref(false)

watch(
  () => route.params.id,
  (id) => {
    store.selectedAppId = typeof id === 'string' && id.trim() ? id : ''
  },
  { immediate: true },
)

const groupedApps = computed(() => groupAppsByCategory(store.apps))

function appPath(sub: string) {
  const id = store.selectedAppId
  return id ? `/${id}/${sub}` : `/${sub}`
}

function navigateAppScoped(sub: string, label: string) {
  mobileOpen.value = false
  if (store.selectedAppId) {
    router.push(sub ? `/${store.selectedAppId}/${sub}` : `/${store.selectedAppId}`)
    return
  }
  pendingAppSub.value = sub
  pendingAppLabel.value = label
}

function confirmPendingApp(appId: string) {
  const sub = pendingAppSub.value ?? ''
  pendingAppSub.value = null
  store.selectedAppId = appId
  router.push(sub ? `/${appId}/${sub}` : `/${appId}`)
}

function selectAllApps() {
  store.selectedAppId = ''
  selectorOpen.value = false
  mobileSelectorOpen.value = false
  router.push('/')
}

function selectApp(id: string) {
  store.selectedAppId = id
  selectorOpen.value = false
  mobileSelectorOpen.value = false
  router.push(`/${id}`)
}

async function handleCreateApp() {
  if (newAppName.value.trim().length < 2) return
  creatingApp.value = true
  try {
    const app = await store.createApp(newAppName.value.trim(), newAppCategory.value)
    newAppName.value = ''
    newAppCategory.value = 'android'
    showNewApp.value = false
    selectorOpen.value = false
    router.push(`/${app.id}`)
  } finally {
    creatingApp.value = false
  }
}

async function handleLogout() {
  await store.logout()
  router.push('/auth')
}

const currentBundle = document.querySelector('script[src*="/assets/index-"]')?.getAttribute('src')?.match(/index-([A-Za-z0-9_-]+)\.js/)?.[1] || ''
const pendingBundle = ref('')
const showUpdateBanner = ref(false)

async function checkDeployUpdate() {
  if (!currentBundle) return
  try {
    const res = await fetch(`/?_t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return
    const html = await res.text()
    const nextBundle = html.match(/index-([A-Za-z0-9_-]+)\.js/)?.[1] || ''
    if (!nextBundle || nextBundle === currentBundle) return
    if (localStorage.getItem('aptabase_acked_bundle') === nextBundle) return
    pendingBundle.value = nextBundle
    showUpdateBanner.value = true
  } catch {
    // silenciar falhas transitórias de rede durante checagem em background
  }
}

function applyUpdate() {
  if (pendingBundle.value) {
    localStorage.setItem('aptabase_acked_bundle', pendingBundle.value)
  }
  showUpdateBanner.value = false
  window.location.reload()
}

function dismissUpdate() {
  if (pendingBundle.value) {
    localStorage.setItem('aptabase_acked_bundle', pendingBundle.value)
  }
  showUpdateBanner.value = false
}

useAutoRefresh(checkDeployUpdate, 45_000)
</script>

<template>
  <div class="min-h-screen flex bg-background text-foreground">
    <!-- Sidebar Desktop (Fixo + Recolhível) -->
    <aside
      class="hidden lg:flex lg:flex-col border-r border-border sticky top-0 h-screen shrink-0 transition-all duration-200 z-30"
      :class="sidebarCollapsed ? 'lg:w-16' : 'lg:w-64'"
      style="background-color: hsl(var(--aw-sidebar))"
    >
      <!-- Seletor de Aplicativo Estilo Appwrite + Botão Recolher -->
      <div
        class="p-3 border-b border-border relative flex gap-2"
        :class="sidebarCollapsed ? 'flex-col items-center' : 'items-center'"
      >
        <button
          @click="selectorOpen = !selectorOpen"
          class="flex items-center justify-between gap-2 rounded-lg hover:bg-secondary text-sm font-medium transition"
          :class="sidebarCollapsed ? 'p-1.5 justify-center' : 'flex-1 min-w-0 px-2.5 py-2'"
          :title="store.selectedAppId ? store.selectedApp?.name : 'Todos os Aplicativos'"
        >
          <span class="flex items-center gap-2.5 min-w-0">
            <img
              v-if="store.selectedAppId && store.selectedApp?.iconPath"
              :src="`/uploads/${store.selectedApp.iconPath}`"
              class="w-6 h-6 rounded object-cover shrink-0"
              alt=""
            />
            <LayoutGrid v-else class="w-5 h-5 text-primary shrink-0" />
            <span v-if="!sidebarCollapsed" class="truncate">
              {{ store.selectedAppId ? store.selectedApp?.name : 'Todos os Aplicativos' }}
            </span>
          </span>
          <ChevronsUpDown v-if="!sidebarCollapsed" class="w-4 h-4 text-muted-foreground shrink-0" />
        </button>
        <button
          @click="toggleSidebar"
          class="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground shrink-0"
          :title="sidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'"
        >
          <PanelLeftOpen v-if="sidebarCollapsed" class="w-4 h-4" />
          <PanelLeftClose v-else class="w-4 h-4" />
        </button>

        <!-- Backdrop para fechar ao clicar fora -->
        <div
          v-if="selectorOpen"
          class="fixed inset-0 z-40"
          @click="selectorOpen = false"
        />

        <!-- Dropdown Categorizado (Opaco) -->
        <div
          v-if="selectorOpen"
          class="absolute z-50 rounded-xl border border-border bg-popover text-popover-foreground p-2 shadow-2xl max-h-[75vh] overflow-y-auto space-y-2"
          :class="sidebarCollapsed ? 'left-16 top-3 w-72' : 'left-3 right-3 top-14'"
          style="background-color: hsl(var(--popover))"
        >
          <button
            @click="selectAllApps"
            class="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm hover:bg-secondary transition"
            :class="!store.selectedAppId ? 'bg-accent text-accent-foreground font-medium' : ''"
          >
            <LayoutGrid class="w-4 h-4 text-primary" />
            <span>Todos os Aplicativos</span>
          </button>

          <div v-for="group in groupedApps" :key="group.category" class="space-y-1 pt-1">
            <div class="px-2.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              {{ CATEGORY_META[group.category].label }}
            </div>
            <button
              v-for="app in group.apps"
              :key="app.id"
              @click="selectApp(app.id)"
              class="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm hover:bg-secondary transition"
              :class="store.selectedAppId === app.id ? 'bg-accent text-accent-foreground font-medium' : ''"
            >
              <img
                v-if="app.iconPath"
                :src="`/uploads/${app.iconPath}`"
                class="w-5 h-5 rounded object-cover shrink-0"
                alt=""
              />
              <div v-else class="w-5 h-5 rounded bg-secondary flex items-center justify-center text-[10px] font-bold shrink-0">
                {{ app.name.slice(0, 1).toUpperCase() }}
              </div>
              <span class="truncate">{{ app.name }}</span>
            </button>
          </div>

          <div class="pt-1 border-t border-border">
            <button
              @click="showNewApp = true; selectorOpen = false"
              class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-primary hover:bg-secondary font-medium"
            >
              <Plus class="w-4 h-4" /> Adicionar app
            </button>
          </div>
        </div>
      </div>

      <!-- Menu Lateral Completo -->
      <nav class="flex-1 p-2.5 space-y-4 overflow-y-auto text-sm">
        <div>
          <RouterLink to="/" class="nav-link" :class="sidebarCollapsed ? 'justify-center px-2' : ''" title="Início" exact-active-class="nav-link-active">
            <LayoutGrid class="w-4 h-4 shrink-0" /> <span v-if="!sidebarCollapsed">Início</span>
          </RouterLink>
        </div>

        <div class="space-y-1">
          <div v-if="!sidebarCollapsed" class="px-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Observabilidade
          </div>
          <RouterLink :to="appPath('analytics')" class="nav-link" :class="sidebarCollapsed ? 'justify-center px-2' : ''" title="Análise" active-class="nav-link-active">
            <BarChart3 class="w-4 h-4 shrink-0" /> <span v-if="!sidebarCollapsed">Análise</span>
          </RouterLink>
          <RouterLink :to="appPath('activity')" class="nav-link" :class="sidebarCollapsed ? 'justify-center px-2' : ''" title="Atividade" active-class="nav-link-active">
            <Activity class="w-4 h-4 shrink-0" /> <span v-if="!sidebarCollapsed">Atividade</span>
          </RouterLink>
          <RouterLink :to="appPath('usage')" class="nav-link" :class="sidebarCollapsed ? 'justify-center px-2' : ''" title="Uso" active-class="nav-link-active">
            <Gauge class="w-4 h-4 shrink-0" /> <span v-if="!sidebarCollapsed">Uso</span>
          </RouterLink>
          <RouterLink :to="appPath('monitors')" class="nav-link" :class="sidebarCollapsed ? 'justify-center px-2' : ''" title="Monitores" active-class="nav-link-active">
            <Bell class="w-4 h-4 shrink-0" /> <span v-if="!sidebarCollapsed">Monitores</span>
          </RouterLink>
        </div>

        <div class="space-y-1">
          <div v-if="!sidebarCollapsed" class="px-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Aplicativo
          </div>
          <button
            type="button"
            @click="navigateAppScoped('', 'Painel')"
            class="nav-link w-full text-left"
            :class="[sidebarCollapsed ? 'justify-center px-2' : '', route.path === `/${store.selectedAppId}` ? 'nav-link-active' : '']"
            title="Painel"
          >
            <LayoutGrid class="w-4 h-4 shrink-0" /> <span v-if="!sidebarCollapsed">Painel</span>
          </button>
          <button
            v-for="item in [
              { sub: 'live', label: 'Visualização ao Vivo', icon: Radio },
              { sub: 'sessions', label: 'Usuários e Sessões', icon: Users },
              { sub: 'funnels', label: 'Funis de Conversão', icon: Filter },
              { sub: 'errors', label: 'Erros e Falhas', icon: AlertTriangle },
              { sub: 'export', label: 'Exportar', icon: Download },
              { sub: 'instructions', label: 'Instruções', icon: Code2 },
              { sub: 'settings', label: 'Configurações', icon: Settings },
            ]"
            :key="item.sub"
            type="button"
            @click="navigateAppScoped(item.sub, item.label)"
            class="nav-link w-full text-left"
            :class="[sidebarCollapsed ? 'justify-center px-2' : '', store.selectedAppId && route.path === `/${store.selectedAppId}/${item.sub}` ? 'nav-link-active' : '']"
            :title="item.label"
          >
            <component :is="item.icon" class="w-4 h-4 shrink-0" /> <span v-if="!sidebarCollapsed">{{ item.label }}</span>
          </button>
        </div>
      </nav>

      <!-- Rodapé Usuário + Tema + Versão -->
      <div v-if="!sidebarCollapsed" class="p-3 border-t border-border space-y-2">
        <div class="flex items-center justify-between gap-2 px-1">
          <div class="min-w-0">
            <div class="text-sm font-medium truncate">{{ store.user?.name }}</div>
            <div class="text-[11px] text-muted-foreground truncate">{{ store.user?.email }}</div>
          </div>
          <div class="flex items-center gap-1">
            <button
              @click="store.toggleTheme"
              class="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground"
              title="Alternar tema"
            >
              <Sun v-if="store.theme === 'dark'" class="w-4 h-4" />
              <Moon v-else class="w-4 h-4" />
            </button>
            <button
              @click="handleLogout"
              class="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-destructive"
              title="Sair"
            >
              <LogOut class="w-4 h-4" />
            </button>
          </div>
        </div>
        <div class="px-1 text-[11px] text-muted-foreground">© 2026 Ricard Tech · {{ store.version }}</div>
      </div>
    </aside>

    <!-- Conteúdo Principal -->
    <div class="flex-1 flex flex-col min-w-0">
      <header class="lg:hidden h-14 px-3 border-b border-border flex items-center justify-between gap-2 bg-card relative z-30">
        <button @click="mobileOpen = !mobileOpen; mobileSelectorOpen = false" class="p-2 rounded-lg hover:bg-secondary shrink-0">
          <X v-if="mobileOpen" class="w-5 h-5" />
          <Menu v-else class="w-5 h-5" />
        </button>

        <button
          @click="mobileSelectorOpen = !mobileSelectorOpen; mobileOpen = false"
          class="flex items-center justify-center gap-2 min-w-0 px-2.5 py-1.5 rounded-lg hover:bg-secondary text-sm font-semibold transition"
        >
          <img
            v-if="store.selectedAppId && store.selectedApp?.iconPath"
            :src="`/uploads/${store.selectedApp.iconPath}`"
            class="w-5 h-5 rounded object-cover shrink-0"
            alt=""
          />
          <LayoutGrid v-else class="w-4 h-4 text-primary shrink-0" />
          <span class="truncate">
            {{ store.selectedAppId ? store.selectedApp?.name : 'Todos os Aplicativos' }}
          </span>
          <ChevronsUpDown class="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        </button>

        <button @click="store.toggleTheme" class="p-2 rounded-lg hover:bg-secondary shrink-0">
          <Sun v-if="store.theme === 'dark'" class="w-4 h-4" />
          <Moon v-else class="w-4 h-4" />
        </button>

        <div
          v-if="mobileSelectorOpen"
          class="fixed inset-0 z-40"
          @click="mobileSelectorOpen = false"
        />

        <div
          v-if="mobileSelectorOpen"
          class="absolute left-3 right-3 top-14 z-50 rounded-xl border border-border bg-popover text-popover-foreground p-2 shadow-2xl max-h-[70vh] overflow-y-auto space-y-2"
          style="background-color: hsl(var(--popover))"
        >
          <button
            @click="selectAllApps"
            class="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm hover:bg-secondary transition"
            :class="!store.selectedAppId ? 'bg-accent text-accent-foreground font-medium' : ''"
          >
            <LayoutGrid class="w-4 h-4 text-primary" />
            <span>Todos os Aplicativos</span>
          </button>

          <div v-for="group in groupedApps" :key="group.category" class="space-y-1 pt-1">
            <div class="px-2.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              {{ CATEGORY_META[group.category].label }}
            </div>
            <button
              v-for="app in group.apps"
              :key="app.id"
              @click="selectApp(app.id)"
              class="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm hover:bg-secondary transition"
              :class="store.selectedAppId === app.id ? 'bg-accent text-accent-foreground font-medium' : ''"
            >
              <img
                v-if="app.iconPath"
                :src="`/uploads/${app.iconPath}`"
                class="w-5 h-5 rounded object-cover shrink-0"
                alt=""
              />
              <div v-else class="w-5 h-5 rounded bg-secondary flex items-center justify-center text-[10px] font-bold shrink-0">
                {{ app.name.slice(0, 1).toUpperCase() }}
              </div>
              <span class="truncate">{{ app.name }}</span>
            </button>
          </div>

          <div class="pt-1 border-t border-border">
            <button
              @click="showNewApp = true; mobileSelectorOpen = false"
              class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-primary hover:bg-secondary font-medium"
            >
              <Plus class="w-4 h-4" /> Adicionar app
            </button>
          </div>
        </div>
      </header>

      <div v-if="mobileOpen" class="lg:hidden border-b border-border bg-card p-3 space-y-1 text-sm">
        <RouterLink @click="mobileOpen = false" to="/" class="nav-link">Início</RouterLink>
        <RouterLink @click="mobileOpen = false" :to="appPath('analytics')" class="nav-link">Análise</RouterLink>
        <RouterLink @click="mobileOpen = false" :to="appPath('activity')" class="nav-link">Atividade</RouterLink>
        <RouterLink @click="mobileOpen = false" :to="appPath('usage')" class="nav-link">Uso</RouterLink>
        <RouterLink @click="mobileOpen = false" :to="appPath('monitors')" class="nav-link">Monitores</RouterLink>
        <button type="button" @click="navigateAppScoped('', 'Painel')" class="nav-link w-full text-left">Painel</button>
        <button type="button" @click="navigateAppScoped('live', 'Visualização ao Vivo')" class="nav-link w-full text-left">Visualização ao Vivo</button>
        <button type="button" @click="navigateAppScoped('sessions', 'Usuários e Sessões')" class="nav-link w-full text-left">Usuários e Sessões</button>
        <button type="button" @click="navigateAppScoped('funnels', 'Funis de Conversão')" class="nav-link w-full text-left">Funis de Conversão</button>
        <button type="button" @click="navigateAppScoped('errors', 'Erros e Falhas')" class="nav-link w-full text-left">Erros e Falhas</button>
        <button type="button" @click="navigateAppScoped('export', 'Exportar')" class="nav-link w-full text-left">Exportar</button>
        <button type="button" @click="navigateAppScoped('instructions', 'Instruções')" class="nav-link w-full text-left">Instruções</button>
        <button type="button" @click="navigateAppScoped('settings', 'Configurações')" class="nav-link w-full text-left">Configurações</button>
      </div>

      <main class="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto overflow-x-auto">
        <RouterView />
      </main>
    </div>

    <!-- Modal Selecionar Aplicativo para Seções Específicas -->
    <div
      v-if="pendingAppSub !== null"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      @click.self="pendingAppSub = null"
    >
      <div class="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-2xl max-h-[80vh] flex flex-col space-y-3">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-base font-semibold">Selecionar aplicativo</h2>
            <p class="text-xs text-muted-foreground">
              Escolha qual aplicativo deseja abrir em <strong>{{ pendingAppLabel }}</strong>.
            </p>
          </div>
          <button type="button" @click="pendingAppSub = null" class="p-1 text-muted-foreground hover:text-foreground">
            <X class="w-4 h-4" />
          </button>
        </div>

        <div class="overflow-y-auto space-y-3 pr-1">
          <div v-for="group in groupedApps" :key="group.category" class="space-y-1">
            <div class="px-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              {{ CATEGORY_META[group.category].label }}
            </div>
            <button
              v-for="app in group.apps"
              :key="app.id"
              type="button"
              @click="confirmPendingApp(app.id)"
              class="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm hover:bg-secondary transition text-left"
            >
              <img
                v-if="app.iconPath"
                :src="`/uploads/${app.iconPath}`"
                class="w-5 h-5 rounded object-cover shrink-0"
                alt=""
              />
              <div v-else class="w-5 h-5 rounded bg-secondary flex items-center justify-center text-[10px] font-bold shrink-0">
                {{ app.name.slice(0, 1).toUpperCase() }}
              </div>
              <span class="truncate font-medium">{{ app.name }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Adicionar Aplicativo com Categoria -->
    <div
      v-if="showNewApp"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      @click.self="showNewApp = false"
    >
      <form
        @submit.prevent="handleCreateApp"
        class="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-2xl space-y-4"
      >
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-lg font-semibold">Adicionar aplicativo</h2>
            <p class="text-xs text-muted-foreground">
              Crie um novo aplicativo para gerar sua App Key e acompanhar a telemetria isolada.
            </p>
          </div>
          <button type="button" @click="showNewApp = false" class="p-1 text-muted-foreground hover:text-foreground">
            <X class="w-4 h-4" />
          </button>
        </div>

        <div class="space-y-1.5">
          <label class="text-xs font-medium text-muted-foreground">Nome do aplicativo</label>
          <input
            v-model="newAppName"
            required
            placeholder="Nome do novo aplicativo"
            class="w-full rounded-lg border border-ring bg-background px-3 py-2 text-sm focus:outline-none"
          />
        </div>

        <div class="space-y-1.5">
          <label class="text-xs font-medium text-muted-foreground">Categoria</label>
          <div class="grid grid-cols-3 gap-2 text-xs font-medium">
            <button
              v-for="opt in [
                { id: 'android', label: 'Aplicativo Android' },
                { id: 'web', label: 'Web' },
                { id: 'server', label: 'Servidor' },
              ] as const"
              :key="opt.id"
              type="button"
              @click="newAppCategory = opt.id"
              class="rounded-lg border px-2.5 py-2 transition"
              :class="newAppCategory === opt.id ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-background text-muted-foreground hover:text-foreground'"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button
            type="button"
            @click="showNewApp = false"
            class="rounded-lg border border-border px-4 py-2 text-xs font-medium hover:bg-secondary"
          >
            Cancelar
          </button>
          <button
            type="submit"
            :disabled="creatingApp"
            class="rounded-lg bg-primary text-white px-4 py-2 text-xs font-medium hover:opacity-90 disabled:opacity-50"
          >
            {{ creatingApp ? 'Criando...' : 'Criar aplicativo' }}
          </button>
        </div>
      </form>
    </div>

    <!-- Banner de Nova Atualização Pós-Deploy -->
    <div
      v-if="showUpdateBanner"
      class="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-blue-500/40 bg-card p-4 shadow-2xl space-y-3"
    >
      <div class="flex items-start justify-between gap-3">
        <div>
          <div class="text-sm font-semibold text-foreground">Nova atualização disponível</div>
          <p class="text-xs text-muted-foreground mt-0.5">
            Uma nova versão do painel foi publicada. Atualize a página para carregar as melhorias.
          </p>
        </div>
        <button @click="dismissUpdate" class="p-1 text-muted-foreground hover:text-foreground" title="Fechar">
          <X class="w-4 h-4" />
        </button>
      </div>
      <div class="flex justify-end gap-2">
        <button @click="dismissUpdate" class="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-secondary">
          Depois
        </button>
        <button @click="applyUpdate" class="rounded-lg bg-blue-600 hover:bg-blue-500 text-white px-3.5 py-1.5 text-xs font-medium">
          Atualizar página
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.nav-link {
  @apply flex items-center gap-2.5 px-3 py-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition;
}
.nav-link-active {
  @apply bg-accent text-accent-foreground font-medium;
}
</style>

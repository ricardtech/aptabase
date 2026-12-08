<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import { apiFetch, buildQuery } from '../lib/api'
import { formatDuration } from '../lib/format'
import { getCountryFlagUrl, getCountryName } from '../lib/countries'
import { useAutoRefresh } from '../lib/useAutoRefresh'
import { ChevronLeft, ChevronRight, Globe, Monitor, Smartphone, Tv } from 'lucide-vue-next'

interface SessionRow {
  id: string
  startedAt: string
  duration: number
  eventsCount: number
  appVersion: string
  countryCode: string
  regionName: string
  osName: string
  osVersion: string
  deviceModel: string
  clientIp?: string | null
  userName?: string | null
}

interface ActivityResponse {
  items: SessionRow[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

const store = useAppStore()
const router = useRouter()
const data = ref<ActivityResponse | null>(null)
const page = ref(1)
const pageSize = ref(25)
const loading = ref(false)
const showFilters = ref(true)
const osFilter = ref('')
const countryFilter = ref('')
const versionFilter = ref('')

async function load() {
  const appId = store.selectedApp?.id
  if (!appId) return
  loading.value = true
  try {
    data.value = await apiFetch<ActivityResponse>(
      `/api/_stats/activity-sessions${buildQuery({
        appId,
        page: page.value,
        pageSize: pageSize.value,
      })}`,
    )
  } finally {
    loading.value = false
  }
}

const osOptions = computed(() => [...new Set((data.value?.items || []).map((s) => s.osName).filter(Boolean))])
const countryOptions = computed(() => [...new Set((data.value?.items || []).map((s) => s.countryCode).filter(Boolean))])
const versionOptions = computed(() => [...new Set((data.value?.items || []).map((s) => s.appVersion).filter(Boolean))])

const filteredItems = computed(() => {
  return (data.value?.items || []).filter((s) => {
    if (osFilter.value && s.osName !== osFilter.value) return false
    if (countryFilter.value && s.countryCode !== countryFilter.value) return false
    if (versionFilter.value && s.appVersion !== versionFilter.value) return false
    return true
  })
})

watch(() => store.selectedApp?.id, () => {
  page.value = 1
  load()
})
watch([page, pageSize], load)
onMounted(load)
useAutoRefresh(load, 15_000, () => page.value === 1)
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Usuários e Sessões</h1>
        <p class="text-sm text-muted-foreground">Histórico de sessões de usuários</p>
      </div>
      <div class="flex items-center gap-2">
        <select v-model.number="pageSize" class="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium">
          <option :value="25">25 / página</option>
          <option :value="50">50 / página</option>
          <option :value="100">100 / página</option>
        </select>
        <button
          @click="showFilters = !showFilters"
          class="rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
        >
          {{ showFilters ? 'Ocultar Filtros' : 'Mostrar Filtros' }}
        </button>
      </div>
    </div>

    <!-- Barra de Filtros (1:1 com SessionsPage.tsx) -->
    <div v-if="showFilters" class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <select v-model="osFilter" class="rounded-lg border border-border bg-card px-3 py-2 text-sm">
        <option value="">Selecionar SO</option>
        <option v-for="o in osOptions" :key="o" :value="o">{{ o }}</option>
      </select>
      <select v-model="countryFilter" class="rounded-lg border border-border bg-card px-3 py-2 text-sm">
        <option value="">Selecionar País</option>
        <option v-for="c in countryOptions" :key="c" :value="c">{{ c }}</option>
      </select>
      <select v-model="versionFilter" class="rounded-lg border border-border bg-card px-3 py-2 text-sm">
        <option value="">Selecionar Versão</option>
        <option v-for="v in versionOptions" :key="v" :value="v">{{ v }}</option>
      </select>
    </div>

    <div class="rounded-xl border border-border bg-card overflow-x-auto">
      <table class="w-full text-sm text-left">
        <thead class="border-b border-border text-xs text-muted-foreground uppercase">
          <tr>
            <th class="px-4 py-3.5">Data / Hora</th>
            <th class="px-4 py-3.5">Usuário / Sessão</th>
            <th class="px-4 py-3.5">Duração</th>
            <th class="px-4 py-3.5 text-right">Eventos</th>
            <th class="px-4 py-3.5">Localização</th>
            <th class="px-4 py-3.5">Sistema Operacional</th>
            <th class="px-4 py-3.5">Versão do App</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          <tr v-if="filteredItems.length === 0">
            <td colspan="7" class="px-4 py-8 text-center text-muted-foreground">
              {{ loading ? 'Carregando...' : 'Nenhuma sessão encontrada.' }}
            </td>
          </tr>
          <tr v-for="s in filteredItems" :key="s.id" @click="router.push(`/${store.selectedApp?.id}/live/${s.id}`)" class="hover:bg-secondary/40 cursor-pointer">
            <td class="px-4 py-3.5 whitespace-nowrap font-mono text-sm">
              {{ new Date(s.startedAt).toLocaleString('pt-BR') }}
            </td>
            <td class="px-4 py-3.5">
              <div class="font-medium">{{ s.userName || 'Anônimo' }}</div>
              <div class="text-xs font-mono text-muted-foreground">{{ s.id.slice(0, 12) }}</div>
            </td>
            <td class="px-4 py-3.5 font-mono whitespace-nowrap">{{ formatDuration(s.duration) }}</td>
            <td class="px-4 py-3.5 text-right font-mono">{{ s.eventsCount }}</td>
            <td class="px-4 py-3.5 whitespace-nowrap">
              <span class="inline-flex items-center gap-2">
                <img
                  v-if="getCountryFlagUrl(s.countryCode)"
                  :src="getCountryFlagUrl(s.countryCode)"
                  class="w-4 h-4 rounded-full object-cover shrink-0"
                  :alt="getCountryName(s.countryCode)"
                />
                <Globe v-else class="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{{ [s.regionName, getCountryName(s.countryCode)].filter(Boolean).join(' · ') || '—' }}</span>
              </span>
            </td>
            <td class="px-4 py-3.5 whitespace-nowrap">
              <span class="inline-flex items-center gap-1.5">
                <Tv v-if="/tv/i.test(s.osName) || /tv/i.test(s.deviceModel || '')" class="w-4 h-4 text-emerald-400 shrink-0" />
                <Smartphone v-else-if="/android|ios/i.test(s.osName)" class="w-4 h-4 text-emerald-400 shrink-0" />
                <Monitor v-else class="w-4 h-4 text-blue-400 shrink-0" />
                <span>{{ s.osName }} {{ s.osVersion }}</span>
              </span>
            </td>
            <td class="px-4 py-3.5 font-mono">{{ s.appVersion || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Paginação -->
    <div v-if="data && data.totalPages > 1" class="flex items-center justify-between text-sm text-muted-foreground">
      <span>Página {{ data.page }} de {{ data.totalPages }} ({{ data.total }} sessões)</span>
      <div class="flex items-center gap-2">
        <button :disabled="page <= 1" @click="page--" class="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 disabled:opacity-40">
          <ChevronLeft class="w-4 h-4" /> Anterior
        </button>
        <button :disabled="page >= data.totalPages" @click="page++" class="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 disabled:opacity-40">
          Próxima <ChevronRight class="w-4 h-4" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import { apiFetch, buildQuery } from '../lib/api'
import { formatDuration } from '../lib/format'
import { getCountryFlagUrl, getCountryName } from '../lib/countries'
import { useAutoRefresh } from '../lib/useAutoRefresh'
import { Activity, ChevronLeft, ChevronRight, Clock, Globe, Network, Server, Smartphone, X } from 'lucide-vue-next'

interface SessionItem {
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
  dnsHost?: string | null
  userName?: string | null
}

interface PaginatedActivities {
  items: SessionItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

interface SessionDetails {
  id: string
  startedAt: string
  duration: number
  eventsCount: number
  appVersion: string
  countryCode: string
  regionName: string
  osName: string
  osVersion: string
  eventsName: string[]
  eventsTimestamp: string[]
  eventsStringProps: string[]
}

const store = useAppStore()
const router = useRouter()
const page = ref(1)
const pageSize = ref(25)
const data = ref<PaginatedActivities | null>(null)
const loading = ref(false)
const selectedTimeline = ref<SessionDetails | null>(null)

async function loadActivities() {
  const appId = store.selectedApp?.id || store.apps[0]?.id
  if (!appId) return
  loading.value = true
  try {
    const qs = buildQuery({ appId, page: page.value, pageSize: pageSize.value })
    data.value = await apiFetch<PaginatedActivities>(`/api/_stats/activity-sessions${qs}`)
  } finally {
    loading.value = false
  }
}

async function openTimeline(sessionId: string) {
  const appId = store.selectedApp?.id || store.apps[0]?.id
  if (!appId) return
  router.push(`/${appId}/live/${sessionId}`)
}

// formatDuration importado de ../lib/format (Xh Ym)

watch(() => store.selectedApp?.id, () => {
  page.value = 1
  loadActivities()
})
watch([page, pageSize], loadActivities)
onMounted(loadActivities)
useAutoRefresh(loadActivities, 15_000, () => page.value === 1)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Atividade</h1>
        <p class="text-sm text-muted-foreground">
          Sessões recebidas de {{ store.selectedApp?.name || '—' }} (paginação completa sem limite de 2h).
        </p>
      </div>
      <select v-model.number="pageSize" class="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs">
        <option :value="25">25 / página</option>
        <option :value="50">50 / página</option>
        <option :value="100">100 / página</option>
      </select>
    </div>

    <!-- Card Principal (1:1 com ActivityPage.tsx) -->
    <div class="rounded-2xl border border-border bg-card overflow-hidden">
      <div class="flex items-start gap-3 border-b border-border px-5 py-4">
        <Activity class="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <p class="text-sm font-medium">Histórico de Sessões</p>
          <p class="mt-0.5 text-xs text-muted-foreground">
            {{ data?.total ? `${data.total} sessões registradas — página ${data.page} de ${data.totalPages}.` : 'As sessões aparecem aqui assim que o aplicativo enviar eventos.' }}
          </p>
        </div>
      </div>

      <div v-if="loading" class="py-12 text-center text-xs text-muted-foreground">Carregando sessões...</div>
      <div v-else-if="!data || data.items.length === 0" class="p-10 text-center space-y-2">
        <Activity class="mx-auto h-10 w-10 text-primary opacity-40" />
        <p class="text-sm font-medium">Nenhuma atividade recente</p>
        <p class="text-xs text-muted-foreground">As sessões aparecem aqui assim que o aplicativo enviar eventos.</p>
      </div>
      <ul v-else class="divide-y divide-border">
        <li
          v-for="s in data.items"
          :key="s.id"
          @click="openTimeline(s.id)"
          class="px-5 py-3.5 hover:bg-secondary/40 cursor-pointer transition flex flex-wrap items-center justify-between gap-4"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-full bg-accent text-accent-foreground flex items-center justify-center text-xs font-bold shrink-0">
              {{ (s.userName || s.id).slice(0, 2).toUpperCase() }}
            </div>
            <div class="min-w-0 space-y-0.5">
              <div class="text-sm font-medium truncate">{{ s.userName || s.id }}</div>
              <div class="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span class="inline-flex items-center gap-1.5">
                  <img
                    v-if="getCountryFlagUrl(s.countryCode)"
                    :src="getCountryFlagUrl(s.countryCode)"
                    class="w-4 h-4 rounded-full object-cover shrink-0"
                    :alt="getCountryName(s.countryCode)"
                  />
                  <Globe v-else class="w-3.5 h-3.5" />
                  {{ [s.regionName, getCountryName(s.countryCode)].filter(Boolean).join(' · ') }}
                </span>
                <span class="inline-flex items-center gap-1"><Smartphone class="w-3 h-3" /> {{ s.deviceModel ? `${s.deviceModel} · ${s.osName} ${s.osVersion}`.trim() : `${s.osName} ${s.osVersion}`.trim() }}</span>
                <span
                  v-if="s.appVersion && s.appVersion !== 'Desconhecida'"
                  class="inline-flex items-center rounded border border-border bg-secondary/70 px-1.5 py-0.5 font-mono text-[11px] text-foreground"
                >
                  {{ s.appVersion.startsWith('v') ? s.appVersion : `v${s.appVersion}` }}
                </span>
                <span v-if="s.clientIp" class="inline-flex items-center gap-1 font-mono break-all"><Network class="w-3 h-3" /> {{ s.clientIp }}</span>
                <span v-if="s.dnsHost" class="inline-flex items-center gap-1 font-mono"><Server class="w-3 h-3" /> {{ s.dnsHost }}</span>
              </div>
            </div>
          </div>
          <div class="text-right text-xs shrink-0 space-y-0.5">
            <div class="font-mono font-medium">{{ s.eventsCount }} eventos · {{ formatDuration(s.duration) }}</div>
            <div class="text-muted-foreground inline-flex items-center gap-1">
              <Clock class="w-3 h-3" /> {{ new Date(s.startedAt).toLocaleString('pt-BR') }}
            </div>
          </div>
        </li>
      </ul>
    </div>

    <!-- Paginação -->
    <div v-if="data && data.totalPages > 1" class="flex items-center justify-between text-xs text-muted-foreground">
      <span>Página {{ data.page }} de {{ data.totalPages }} ({{ data.total }} registros)</span>
      <div class="flex items-center gap-2">
        <button :disabled="page <= 1" @click="page--" class="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 disabled:opacity-40">
          <ChevronLeft class="w-4 h-4" /> Anterior
        </button>
        <button :disabled="page >= data.totalPages" @click="page++" class="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 disabled:opacity-40">
          Próxima <ChevronRight class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- Modal Linha do Tempo da Sessão -->
    <div v-if="selectedTimeline" class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" @click.self="selectedTimeline = null">
      <div class="w-full max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-2xl max-h-[80vh] flex flex-col space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-lg font-semibold">Linha do Tempo da Sessão</h2>
            <p class="text-xs font-mono text-muted-foreground">{{ selectedTimeline.id }} · {{ selectedTimeline.osName }} {{ selectedTimeline.osVersion }}</p>
          </div>
          <button @click="selectedTimeline = null" class="p-1 text-muted-foreground hover:text-foreground"><X class="w-4 h-4" /></button>
        </div>
        <div class="overflow-y-auto space-y-2 pr-1">
          <div
            v-for="(evName, idx) in selectedTimeline.eventsName"
            :key="idx"
            class="rounded-lg border border-border bg-background/60 p-3 text-xs space-y-1"
          >
            <div class="flex justify-between font-medium">
              <span class="text-primary">{{ evName }}</span>
              <span class="text-muted-foreground">{{ selectedTimeline.eventsTimestamp[idx] }}</span>
            </div>
            <pre v-if="selectedTimeline.eventsStringProps[idx] && selectedTimeline.eventsStringProps[idx] !== '{}'" class="text-[11px] font-mono text-muted-foreground overflow-x-auto">{{ selectedTimeline.eventsStringProps[idx] }}</pre>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useAppStore } from '../stores/app'
import { apiFetch, buildQuery } from '../lib/api'
import { formatDuration } from '../lib/format'
import { getCountryFlagUrl, getCountryName } from '../lib/countries'
import { useAutoRefresh } from '../lib/useAutoRefresh'
import { Layers, ChevronLeft, ChevronRight } from 'lucide-vue-next'

type Period = '24h' | '7d' | '30d' | 'all'
type ResourceTab = 'eventos' | 'sistemas' | 'versoes' | 'paises' | 'dispositivos'

const tabs: { id: ResourceTab; label: string; endpoint: string; empty: string }[] = [
  { id: 'eventos', label: 'Eventos', endpoint: 'top-events', empty: 'Nenhum evento no período.' },
  { id: 'sistemas', label: 'Sistemas', endpoint: 'top-operatingsystems', empty: 'Nenhum sistema operacional no período.' },
  { id: 'versoes', label: 'Versões', endpoint: 'top-appversions', empty: 'Nenhuma versão de app no período.' },
  { id: 'paises', label: 'Países', endpoint: 'top-countries', empty: 'Nenhum país no período.' },
  { id: 'dispositivos', label: 'Dispositivos', endpoint: 'top-devices', empty: 'Nenhum dispositivo no período.' },
]

interface TopItem {
  name: string
  value: number
}
interface BandwidthRow {
  bucketHour: string
  inboundBytes: number
  outboundBytes: number
  requestsCount: number
}

const store = useAppStore()
const period = ref<Period>('24h')
const tab = ref<ResourceTab>('eventos')
const loading = ref(false)
const totals = ref({ users: 0, sessions: 0, events: 0, duration: 0 })
const topItems = ref<TopItem[]>([])
const bandwidth = ref<BandwidthRow[]>([])
const bwPage = ref(1)
const bwPageSize = 15
const bwTotalPages = computed(() => Math.max(1, Math.ceil(bandwidth.value.length / bwPageSize)))
const pagedBandwidth = computed(() =>
  bandwidth.value.slice((bwPage.value - 1) * bwPageSize, bwPage.value * bwPageSize),
)

const activeTab = computed(() => tabs.find((t) => t.id === tab.value) ?? tabs[0])
const maxVal = computed(() => Math.max(1, ...topItems.value.map((i) => i.value || 0)))

function dateRange() {
  const now = new Date()
  const granularity = period.value === '24h' ? 'Hour' : 'Day'
  if (period.value === 'all') {
    const start = new Date(now.getTime() - 365 * 24 * 3600_000)
    return { dateFrom: start.toISOString(), dateTo: now.toISOString(), granularity }
  }
  const hours = period.value === '24h' ? 24 : period.value === '7d' ? 24 * 7 : 24 * 30
  const start = new Date(now.getTime() - hours * 3600_000)
  return { dateFrom: start.toISOString(), dateTo: now.toISOString(), granularity }
}

// formatDuration importado de ../lib/format (Xh Ym)

async function load() {
  const appId = store.selectedApp?.id || store.apps[0]?.id
  if (!appId) return
  bwPage.value = 1
  loading.value = true
  try {
    const qs = buildQuery({ appId, ...dateRange() })
    const [m, items, bw] = await Promise.all([
      apiFetch<{ current: { dailyUsers: number; sessions: number; events: number; durationSeconds: number } }>(`/api/_stats/metrics${qs}`).catch(() => null),
      apiFetch<TopItem[]>(`/api/_stats/${activeTab.value.endpoint}${qs}`).catch(() => []),
      apiFetch<BandwidthRow[]>(`/api/_stats/bandwidth?appId=${encodeURIComponent(appId)}`).catch(() => []),
    ])
    if (m?.current) {
      totals.value = {
        users: Math.round(m.current.dailyUsers || 0),
        sessions: m.current.sessions || 0,
        events: m.current.events || 0,
        duration: m.current.durationSeconds || 0,
      }
    }
    topItems.value = items
    bandwidth.value = bw
  } finally {
    loading.value = false
  }
}

watch([() => store.selectedApp?.id, period, tab], load)
onMounted(load)
useAutoRefresh(load, 60_000)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Uso</h1>
        <p class="text-sm text-muted-foreground">
          Consumo de eventos, sessões, banda e distribuição de recursos de {{ store.selectedApp?.name || '—' }}.
        </p>
      </div>
      <select v-model="period" class="rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium">
        <option value="24h">Últimas 24 horas</option>
        <option value="7d">Últimos 7 dias</option>
        <option value="30d">Últimos 30 dias</option>
        <option value="all">Todo o período</option>
      </select>
    </div>

    <!-- 4 Cards de Resumo -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="rounded-2xl border border-border bg-card p-4">
        <div class="text-sm text-muted-foreground">Usuários</div>
        <div class="text-2xl font-bold mt-1">{{ totals.users.toLocaleString('pt-BR') }}</div>
      </div>
      <div class="rounded-2xl border border-border bg-card p-4">
        <div class="text-sm text-muted-foreground">Sessões</div>
        <div class="text-2xl font-bold mt-1">{{ totals.sessions.toLocaleString('pt-BR') }}</div>
      </div>
      <div class="rounded-2xl border border-border bg-card p-4">
        <div class="text-sm text-muted-foreground">Eventos</div>
        <div class="text-2xl font-bold mt-1">{{ totals.events.toLocaleString('pt-BR') }}</div>
      </div>
      <div class="rounded-2xl border border-border bg-card p-4">
        <div class="text-sm text-muted-foreground">Duração média</div>
        <div class="text-2xl font-bold mt-1">{{ formatDuration(totals.duration) }}</div>
      </div>
    </div>

    <!-- 5 Abas de Recursos (1:1 com UsagePage.tsx) -->
    <div class="rounded-2xl border border-border bg-card overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-border">
        <div class="flex items-center gap-2 text-sm font-medium">
          <Layers class="w-4 h-4 text-primary" /> Recursos por categoria
        </div>
        <div class="flex flex-wrap gap-1.5 text-sm">
          <button
            v-for="t in tabs"
            :key="t.id"
            @click="tab = t.id"
            class="px-3 py-1.5 rounded-lg transition"
            :class="tab === t.id ? 'bg-blue-600 text-white font-medium' : 'bg-secondary text-muted-foreground hover:text-foreground'"
          >
            {{ t.label }}
          </button>
        </div>
      </div>

      <div class="p-5">
        <div v-if="loading" class="text-sm text-muted-foreground py-8 text-center">Carregando...</div>
        <div v-else-if="topItems.length === 0" class="text-sm text-muted-foreground py-8 text-center">
          {{ activeTab.empty }}
        </div>
        <div v-else class="space-y-3">
          <div v-for="item in topItems.slice(0, 15)" :key="item.name" class="space-y-1">
            <div class="flex justify-between text-sm">
              <span class="font-medium truncate pr-4 inline-flex items-center gap-2">
                <img
                  v-if="tab === 'paises' && getCountryFlagUrl(item.name)"
                  :src="getCountryFlagUrl(item.name)"
                  class="w-4 h-4 rounded-full object-cover shrink-0"
                  :alt="getCountryName(item.name)"
                />
                <span>{{ tab === 'paises' ? getCountryName(item.name) : item.name }}</span>
              </span>
              <span class="font-mono text-muted-foreground">{{ Math.round(item.value).toLocaleString('pt-BR') }}</span>
            </div>
            <div class="h-2 rounded-full bg-secondary overflow-hidden">
              <div
                class="h-full bg-blue-600 rounded-full"
                :style="{ width: `${Math.min(100, (item.value / maxVal) * 100)}%` }"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Banda HTTP por Hora -->
    <div class="rounded-2xl border border-border bg-card overflow-x-auto">
      <div class="px-5 py-3 border-b border-border text-sm font-semibold">Consumo de Banda HTTP (por hora)</div>
      <table class="w-full text-sm text-left">
        <thead class="border-b border-border text-xs text-muted-foreground uppercase">
          <tr>
            <th class="px-4 py-3">Hora</th>
            <th class="px-4 py-3 text-right">Requisições</th>
            <th class="px-4 py-3 text-right">Entrada (KB)</th>
            <th class="px-4 py-3 text-right">Saída (KB)</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          <tr v-if="pagedBandwidth.length === 0">
            <td colspan="4" class="px-4 py-6 text-center text-sm text-muted-foreground">Sem registros de banda ainda.</td>
          </tr>
          <tr v-for="r in pagedBandwidth" :key="r.bucketHour">
            <td class="px-4 py-2.5 text-sm">{{ new Date(r.bucketHour).toLocaleString('pt-BR') }}</td>
            <td class="px-4 py-2.5 text-right font-mono text-sm">{{ r.requestsCount }}</td>
            <td class="px-4 py-2.5 text-right font-mono text-sm">{{ (r.inboundBytes / 1024).toFixed(1) }}</td>
            <td class="px-4 py-2.5 text-right font-mono text-sm">{{ (r.outboundBytes / 1024).toFixed(1) }}</td>
          </tr>
        </tbody>
      </table>
      <div v-if="bwTotalPages > 1" class="flex items-center justify-between px-5 py-3 border-t border-border text-sm text-muted-foreground">
        <span>Página {{ bwPage }} de {{ bwTotalPages }} ({{ bandwidth.length }} registros)</span>
        <div class="flex items-center gap-2">
          <button :disabled="bwPage <= 1" @click="bwPage--" class="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 disabled:opacity-40">
            <ChevronLeft class="w-4 h-4" /> Anterior
          </button>
          <button :disabled="bwPage >= bwTotalPages" @click="bwPage++" class="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 disabled:opacity-40">
            Próxima <ChevronRight class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

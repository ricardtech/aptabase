<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useAppStore } from '../stores/app'
import { apiFetch, buildQuery } from '../lib/api'
import { getAppCategory } from '../lib/app-categories'
import { formatDuration, formatBytes } from '../lib/format'
import { getCountryFlagUrl, getCountryName } from '../lib/countries'
import { useAutoRefresh } from '../lib/useAutoRefresh'
import { Chart, registerables } from 'chart.js'
import { Smartphone, Activity, Globe, Cpu, Radio } from 'lucide-vue-next'

Chart.register(...registerables)

const store = useAppStore()
const period = ref<'24h' | '7d' | '30d'>('24h')
const loading = ref(false)
const chartCanvas = ref<HTMLCanvasElement | null>(null)
let chartInstance: Chart | null = null

interface KeyMetrics {
  current: { dailyUsers: number; sessions: number; events: number; durationSeconds: number }
  previous: { dailyUsers: number; sessions: number; events: number; durationSeconds: number }
}
interface PeriodicPoint {
  period: string
  users: number
  sessions: number
  events: number
}
interface TopItem {
  name: string
  value: number
}
interface BandwidthRow {
  inboundBytes: number
  outboundBytes: number
  requestsCount: number
}

const metrics = ref<KeyMetrics | null>(null)
const liveCount = ref(0)
const topCountries = ref<TopItem[]>([])
const topRegions = ref<TopItem[]>([])
const topEvents = ref<TopItem[]>([])
const topDevices = ref<TopItem[]>([])
const topOs = ref<TopItem[]>([])
const topVersions = ref<TopItem[]>([])
const trafficSources = ref<TopItem[]>([])
const bandwidth = ref<BandwidthRow[]>([])

const techTab = ref<'os' | 'devices' | 'versions'>('devices')
const locTab = ref<'countries' | 'regions'>('countries')

const isAndroid = computed(() =>
  store.selectedApp ? getAppCategory(store.selectedApp) === 'android' : false,
)

const bwTotals = computed(() => {
  let inbound = 0
  let outbound = 0
  let reqs = 0
  for (const r of bandwidth.value) {
    inbound += r.inboundBytes || 0
    outbound += r.outboundBytes || 0
    reqs += r.requestsCount || 0
  }
  return { inbound, outbound, total: inbound + outbound, reqs }
})

function growth(curr: number, prev: number) {
  if (!prev) return curr > 0 ? '+100,0%' : '0,0%'
  const pct = (((curr - prev) / prev) * 100).toFixed(1).replace('.', ',')
  return `${curr >= prev ? '+' : ''}${pct}%`
}

function dateRange() {
  const to = new Date()
  const hours = period.value === '24h' ? 24 : period.value === '7d' ? 24 * 7 : 24 * 30
  const from = new Date(to.getTime() - hours * 3600_000)
  return {
    dateFrom: from.toISOString(),
    dateTo: to.toISOString(),
    granularity: period.value === '24h' ? 'Hour' : 'Day',
  }
}

function mergeTopLists(lists: TopItem[][], limit: number): TopItem[] {
  const map = new Map<string, number>()
  for (const list of lists) {
    for (const item of list) {
      map.set(item.name, (map.get(item.name) || 0) + Number(item.value || 0))
    }
  }
  return Array.from(map.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit)
}

async function loadData() {
  const targetIds = store.selectedAppId
    ? [store.selectedAppId]
    : store.apps.map((a) => a.id)
  if (targetIds.length === 0) return
  loading.value = true
  try {
    const perApp = await Promise.all(
      targetIds.map(async (appId) => {
        const qs = buildQuery({ appId, ...dateRange() })
        const [m, p, ev, co, reg, dev, os, ver, src, live, bw] = await Promise.all([
          apiFetch<KeyMetrics>(`/api/_stats/metrics${qs}`).catch(() => null),
          apiFetch<PeriodicPoint[]>(`/api/_stats/periodic${qs}`).catch(() => []),
          apiFetch<TopItem[]>(`/api/_stats/top-events${qs}`).catch(() => []),
          apiFetch<TopItem[]>(`/api/_stats/top-countries${qs}`).catch(() => []),
          apiFetch<TopItem[]>(`/api/_stats/top-regions${qs}`).catch(() => []),
          apiFetch<TopItem[]>(`/api/_stats/top-devices${qs}`).catch(() => []),
          apiFetch<TopItem[]>(`/api/_stats/top-operatingsystems${qs}`).catch(() => []),
          apiFetch<TopItem[]>(`/api/_stats/top-appversions${qs}`).catch(() => []),
          apiFetch<TopItem[]>(`/api/_stats/traffic-sources${qs}`).catch(() => []),
          apiFetch<unknown[]>(`/api/_stats/live-sessions?appId=${appId}`).catch(() => []),
          apiFetch<BandwidthRow[]>(`/api/_stats/bandwidth?appId=${appId}`).catch(() => []),
        ])
        return { m, p, ev, co, reg, dev, os, ver, src, live, bw }
      }),
    )

    const sumMetrics: KeyMetrics = {
      current: { dailyUsers: 0, sessions: 0, events: 0, durationSeconds: 0 },
      previous: { dailyUsers: 0, sessions: 0, events: 0, durationSeconds: 0 },
    }
    let durSum = 0
    let durCount = 0
    const periodicMap = new Map<string, PeriodicPoint>()
    let liveTotal = 0
    const bwAll: BandwidthRow[] = []

    for (const r of perApp) {
      if (r.m) {
        sumMetrics.current.dailyUsers += r.m.current.dailyUsers || 0
        sumMetrics.current.sessions += r.m.current.sessions || 0
        sumMetrics.current.events += r.m.current.events || 0
        if ((r.m.current.durationSeconds || 0) > 0) {
          durSum += r.m.current.durationSeconds
          durCount++
        }
        sumMetrics.previous.dailyUsers += r.m.previous.dailyUsers || 0
        sumMetrics.previous.sessions += r.m.previous.sessions || 0
        sumMetrics.previous.events += r.m.previous.events || 0
      }
      for (const pt of r.p) {
        const cur = periodicMap.get(pt.period) || { period: pt.period, users: 0, sessions: 0, events: 0 }
        cur.users += pt.users || 0
        cur.sessions += pt.sessions || 0
        cur.events += pt.events || 0
        periodicMap.set(pt.period, cur)
      }
      liveTotal += Array.isArray(r.live) ? r.live.length : 0
      bwAll.push(...r.bw)
    }
    if (durCount > 0) sumMetrics.current.durationSeconds = durSum / durCount

    metrics.value = sumMetrics
    topEvents.value = mergeTopLists(perApp.map((r) => r.ev), 10)
    topCountries.value = mergeTopLists(perApp.map((r) => r.co), 10)
    topRegions.value = mergeTopLists(perApp.map((r) => r.reg), 10)
    topDevices.value = mergeTopLists(perApp.map((r) => r.dev), 10)
    topOs.value = mergeTopLists(perApp.map((r) => r.os), 10)
    topVersions.value = mergeTopLists(perApp.map((r) => r.ver), 10)
    trafficSources.value = mergeTopLists(perApp.map((r) => r.src), 8)
    liveCount.value = liveTotal
    bandwidth.value = bwAll

    const pSorted = Array.from(periodicMap.values()).sort((a, b) => a.period.localeCompare(b.period))
    await nextTick()
    renderChart(pSorted)
  } finally {
    loading.value = false
  }
}

const techItems = computed(() =>
  techTab.value === 'os' ? topOs.value : techTab.value === 'devices' ? topDevices.value : topVersions.value,
)
const locItems = computed(() => (locTab.value === 'countries' ? topCountries.value : topRegions.value))

function renderChart(rows: PeriodicPoint[]) {
  if (!chartCanvas.value) return
  chartInstance?.destroy()
  chartInstance = new Chart(chartCanvas.value, {
    type: 'line',
    data: {
      labels: rows.map((r) =>
        new Date(r.period).toLocaleDateString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          hour: period.value === '24h' ? '2-digit' : undefined,
        }),
      ),
      datasets: [
        {
          label: 'Sessões',
          data: rows.map((r) => r.sessions),
          borderColor: '#22c55e',
          backgroundColor: 'rgba(34, 197, 94, 0.1)',
          tension: 0.3,
        },
        {
          label: 'Eventos',
          data: rows.map((r) => r.events),
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.14)',
          tension: 0.3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#94a3b8' } } },
      scales: {
        x: { ticks: { color: '#64748b' }, grid: { color: 'rgba(148,163,184,0.08)' } },
        y: { ticks: { color: '#64748b' }, grid: { color: 'rgba(148,163,184,0.08)' }, beginAtZero: true },
      },
    },
  })
}

watch([() => store.selectedAppId, () => store.apps.length, period], loadData)
onMounted(loadData)
useAutoRefresh(loadData, 30_000)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Visão geral</h1>
        <p class="text-sm text-muted-foreground">
          Telemetria e engajamento de {{ store.selectedAppId ? store.selectedApp?.name : 'Todos os Aplicativos' }}.
        </p>
      </div>
      <select v-model="period" class="rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium">
        <option value="24h">Últimas 24 horas</option>
        <option value="7d">Últimos 7 dias</option>
        <option value="30d">Últimos 30 dias</option>
      </select>
    </div>

    <!-- 5 Cards Principais -->
    <div class="grid grid-cols-2 lg:grid-cols-5 gap-4">
      <div class="rounded-xl border border-border bg-card p-4">
        <div class="flex items-baseline gap-2">
          <span class="text-2xl font-bold">{{ Math.round(metrics?.current.dailyUsers || 0) }}</span>
          <span class="text-sm text-emerald-400">{{ growth(metrics?.current.dailyUsers || 0, metrics?.previous.dailyUsers || 0) }}</span>
        </div>
        <div class="text-sm text-muted-foreground mt-1">{{ isAndroid ? 'Usuários ativos' : 'Visitantes únicos' }}</div>
      </div>

      <div class="rounded-xl border border-border bg-card p-4">
        <div class="flex items-baseline gap-2">
          <span class="text-2xl font-bold">{{ metrics?.current.sessions || 0 }}</span>
          <span class="text-sm text-emerald-400">{{ growth(metrics?.current.sessions || 0, metrics?.previous.sessions || 0) }}</span>
        </div>
        <div class="text-sm text-muted-foreground mt-1">{{ isAndroid ? 'Sessões' : 'Visitas' }}</div>
      </div>

      <div class="rounded-xl border border-border bg-card p-4">
        <div class="flex items-baseline gap-2">
          <span class="text-2xl font-bold">{{ metrics?.current.events || 0 }}</span>
          <span class="text-sm text-emerald-400">{{ growth(metrics?.current.events || 0, metrics?.previous.events || 0) }}</span>
        </div>
        <div class="text-sm text-muted-foreground mt-1">{{ isAndroid ? 'Eventos' : 'Pageviews / Eventos' }}</div>
      </div>

      <div class="rounded-xl border border-border bg-card p-4">
        <div class="flex items-baseline gap-2">
          <span class="text-2xl font-bold">{{ formatDuration(metrics?.current.durationSeconds || 0) }}</span>
          <span class="text-sm text-emerald-400">{{ growth(metrics?.current.durationSeconds || 0, metrics?.previous.durationSeconds || 0) }}</span>
        </div>
        <div class="text-sm text-muted-foreground mt-1">{{ isAndroid ? 'Duração da sessão' : 'Duração da visita' }}</div>
      </div>

      <div class="rounded-xl border border-border bg-card p-4">
        <div class="flex items-baseline gap-2">
          <span class="text-2xl font-bold">{{ liveCount }}</span>
          <span class="text-sm text-muted-foreground">agora</span>
        </div>
        <div class="text-sm text-muted-foreground mt-1">Sessões ao vivo</div>
      </div>
    </div>

    <!-- Gráfico + Top países -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="lg:col-span-2 rounded-xl border border-border bg-card p-5 space-y-4">
        <h2 class="text-sm font-semibold">Atividade ao longo do tempo</h2>
        <div class="h-64">
          <canvas ref="chartCanvas" />
        </div>
      </div>

      <div class="rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-semibold">Top países</h2>
          <span class="text-xs text-primary">Ver tudo</span>
        </div>
        <div v-if="topCountries.length === 0" class="text-sm text-muted-foreground py-6 text-center">
          Sem países no período.
        </div>
        <div v-else class="space-y-3">
          <div v-for="c in topCountries.slice(0, 6)" :key="c.name" class="space-y-1">
            <div class="flex justify-between text-sm">
              <span class="inline-flex items-center gap-2">
                <img
                  v-if="getCountryFlagUrl(c.name)"
                  :src="getCountryFlagUrl(c.name)"
                  class="w-4 h-4 rounded-full object-cover shrink-0"
                  :alt="getCountryName(c.name)"
                />
                <span>{{ getCountryName(c.name) }}</span>
              </span>
              <span class="font-mono">{{ Math.round(c.value) }}</span>
            </div>
            <div class="h-1.5 rounded-full bg-secondary overflow-hidden">
              <div
                class="h-full bg-blue-600 rounded-full"
                :style="{ width: `${Math.min(100, (c.value / Math.max(1, topCountries[0]?.value || 1)) * 100)}%` }"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 4 Cards Adaptativos (1:1 com AppAnalyticsPanels.tsx — Prints 2, 5, 6, 7) -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <!-- Card 1: Instalações APK (Android) OU Fontes de Tráfego (Web) -->
      <div v-if="isAndroid" class="rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold flex items-center gap-2">
            <Smartphone class="w-4 h-4 text-primary" /> Instalações &amp; Versões do APK
          </h3>
          <span class="text-xs text-muted-foreground">Versão</span>
        </div>
        <div v-if="topVersions.length === 0" class="text-sm text-muted-foreground py-4">Sem versões registradas.</div>
        <div v-else class="space-y-2.5">
          <div v-for="v in topVersions.slice(0, 6)" :key="v.name" class="space-y-1">
            <div class="flex justify-between text-sm">
              <span>{{ v.name }}</span>
              <span class="font-mono text-muted-foreground">{{ Math.round(v.value) }}</span>
            </div>
            <div class="h-1.5 rounded-full bg-secondary overflow-hidden">
              <div class="h-full bg-blue-600 rounded-full" :style="{ width: `${Math.min(100, (v.value / Math.max(1, topVersions[0]?.value || 1)) * 100)}%` }" />
            </div>
          </div>
        </div>
      </div>

      <div v-else class="rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold flex items-center gap-2">
            <Radio class="w-4 h-4 text-primary" /> Fontes de tráfego
          </h3>
          <span class="text-xs text-muted-foreground">Sessões</span>
        </div>
        <div v-if="trafficSources.length === 0" class="text-sm text-muted-foreground py-4">Sem fontes registradas.</div>
        <div v-else class="space-y-2.5">
          <div v-for="src in trafficSources" :key="src.name" class="space-y-1">
            <div class="flex justify-between text-sm">
              <span class="truncate pr-2">{{ src.name }}</span>
              <span class="font-mono text-muted-foreground">{{ Math.round(src.value) }}</span>
            </div>
            <div class="h-1.5 rounded-full bg-secondary overflow-hidden">
              <div class="h-full bg-blue-600 rounded-full" :style="{ width: `${Math.min(100, (src.value / Math.max(1, trafficSources[0]?.value || 1)) * 100)}%` }" />
            </div>
          </div>
        </div>
      </div>

      <!-- Card 2: Consumo de Banda na API -->
      <div class="rounded-xl border border-border bg-card p-5 space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold">Consumo de Banda na API</h3>
          <span class="text-xs text-muted-foreground">{{ bwTotals.reqs.toLocaleString('pt-BR') }} reqs</span>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <div class="rounded-lg border border-border bg-background/50 p-3">
            <div class="text-xs text-emerald-400">↙ Entrada</div>
            <div class="text-lg font-bold mt-1">{{ formatBytes(bwTotals.inbound) }}</div>
          </div>
          <div class="rounded-lg border border-border bg-background/50 p-3">
            <div class="text-xs text-blue-400">↗ Saída</div>
            <div class="text-lg font-bold mt-1">{{ formatBytes(bwTotals.outbound) }}</div>
          </div>
          <div class="rounded-lg border border-border bg-background/50 p-3">
            <div class="text-xs text-muted-foreground">Total</div>
            <div class="text-lg font-bold mt-1">{{ formatBytes(bwTotals.total) }}</div>
          </div>
        </div>
        <p class="text-xs text-muted-foreground">Medição real de tráfego HTTP (ingestão SDK/script e consultas deste aplicativo).</p>
      </div>

      <!-- Card 3: Eventos & Telas / Páginas & Eventos Web -->
      <div class="rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-semibold flex items-center gap-2">
            <Activity class="w-4 h-4 text-primary" />
            {{ isAndroid ? 'Eventos & Telas do App' : 'Páginas & Eventos Web' }}
          </h3>
          <span class="text-xs text-muted-foreground">Eventos</span>
        </div>
        <div v-if="topEvents.length === 0" class="text-sm text-muted-foreground py-4">Sem eventos no período.</div>
        <div v-else class="space-y-2.5">
          <div v-for="ev in topEvents.slice(0, 7)" :key="ev.name" class="space-y-1">
            <div class="flex justify-between text-sm">
              <span class="truncate pr-2">{{ ev.name }}</span>
              <span class="font-mono text-muted-foreground">{{ Math.round(ev.value) }}</span>
            </div>
            <div class="h-1.5 rounded-full bg-secondary overflow-hidden">
              <div class="h-full bg-blue-600 rounded-full" :style="{ width: `${Math.min(100, (ev.value / Math.max(1, topEvents[0]?.value || 1)) * 100)}%` }" />
            </div>
          </div>
        </div>
      </div>

      <!-- Card 4: Tecnologia (Sistemas | Dispositivos | Versões) -->
      <div class="rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold flex items-center gap-2">
            <Cpu class="w-4 h-4 text-primary" /> Tecnologia
          </h3>
          <div class="flex gap-1 rounded-lg bg-secondary p-0.5 text-xs">
            <button @click="techTab = 'os'" :class="techTab === 'os' ? 'bg-card text-foreground' : 'text-muted-foreground'" class="px-2.5 py-1 rounded-md">Sistemas</button>
            <button @click="techTab = 'devices'" :class="techTab === 'devices' ? 'bg-card text-foreground' : 'text-muted-foreground'" class="px-2.5 py-1 rounded-md">Dispositivos</button>
            <button @click="techTab = 'versions'" :class="techTab === 'versions' ? 'bg-card text-foreground' : 'text-muted-foreground'" class="px-2.5 py-1 rounded-md">Versões</button>
          </div>
        </div>
        <div v-if="techItems.length === 0" class="text-sm text-muted-foreground py-4">Sem dados neste período.</div>
        <div v-else class="space-y-2.5">
          <div v-for="it in techItems.slice(0, 6)" :key="it.name" class="space-y-1">
            <div class="flex justify-between text-sm">
              <span class="truncate pr-2">{{ it.name }}</span>
              <span class="font-mono text-muted-foreground">{{ Math.round(it.value) }}</span>
            </div>
            <div class="h-1.5 rounded-full bg-secondary overflow-hidden">
              <div class="h-full bg-blue-600 rounded-full" :style="{ width: `${Math.min(100, (it.value / Math.max(1, techItems[0]?.value || 1)) * 100)}%` }" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Localizações (Países | Regiões) -->
    <div class="rounded-xl border border-border bg-card p-5 space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-semibold flex items-center gap-2">
          <Globe class="w-4 h-4 text-primary" /> Localizações
        </h3>
        <div class="flex gap-1 rounded-lg bg-secondary p-0.5 text-xs">
          <button @click="locTab = 'countries'" :class="locTab === 'countries' ? 'bg-card text-foreground' : 'text-muted-foreground'" class="px-2.5 py-1 rounded-md">Países</button>
          <button @click="locTab = 'regions'" :class="locTab === 'regions' ? 'bg-card text-foreground' : 'text-muted-foreground'" class="px-2.5 py-1 rounded-md">Regiões</button>
        </div>
      </div>
      <div v-if="locItems.length === 0" class="text-sm text-muted-foreground py-4">Sem localizações registradas.</div>
      <div v-else class="space-y-2.5">
        <div v-for="l in locItems.slice(0, 8)" :key="l.name" class="space-y-1">
          <div class="flex justify-between text-sm">
            <span class="inline-flex items-center gap-2">
              <img
                v-if="locTab === 'countries' && getCountryFlagUrl(l.name)"
                :src="getCountryFlagUrl(l.name)"
                class="w-4 h-4 rounded-full object-cover shrink-0"
                :alt="getCountryName(l.name)"
              />
              <span>{{ locTab === 'countries' ? getCountryName(l.name) : l.name }}</span>
            </span>
            <span class="font-mono text-muted-foreground">{{ Math.round(l.value) }}</span>
          </div>
          <div class="h-1.5 rounded-full bg-secondary overflow-hidden">
            <div class="h-full bg-blue-600 rounded-full" :style="{ width: `${Math.min(100, (l.value / Math.max(1, locItems[0]?.value || 1)) * 100)}%` }" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

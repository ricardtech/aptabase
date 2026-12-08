<script setup lang="ts">
import { ref, watch, onMounted, nextTick } from 'vue'
import { useAutoRefresh } from '../lib/useAutoRefresh'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import { apiFetch, buildQuery } from '../lib/api'
import { Chart, registerables } from 'chart.js'

Chart.register(...registerables)

const store = useAppStore()
const router = useRouter()
const period = ref<'24h' | '7d' | '30d'>('24h')
const chartMode = ref<'activity' | 'bandwidth'>('bandwidth')
const chartCanvas = ref<HTMLCanvasElement | null>(null)
let chartInstance: Chart | null = null

const totalBandwidthBytes = ref(0)
const totalRequests = ref(0)
const totalEvents = ref(0)
const totalUsers = ref(0)
const totalSessions = ref(0)
const liveSessionsCount = ref(0)
const perApp = ref<{ id: string; name: string; events: number }[]>([])

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function loadUnified() {
  if (store.apps.length === 0) return
  const to = new Date()
  const hours = period.value === '24h' ? 24 : period.value === '7d' ? 24 * 7 : 24 * 30
  const from = new Date(to.getTime() - hours * 3600_000)
  const granularity = period.value === '24h' ? 'Hour' : 'Day'

  const results = await Promise.all(
    store.apps.map(async (app) => {
      const qs = buildQuery({
        appId: app.id,
        dateFrom: from.toISOString(),
        dateTo: to.toISOString(),
        granularity,
      })
      const [metrics, periodic, live, bw] = await Promise.all([
        apiFetch<{ current: { dailyUsers: number; sessions: number; events: number } }>(`/api/_stats/metrics${qs}`).catch(() => ({ current: { dailyUsers: 0, sessions: 0, events: 0 } })),
        apiFetch<{ period: string; sessions: number; events: number }[]>(`/api/_stats/periodic${qs}`).catch(() => []),
        apiFetch<unknown[]>(`/api/_stats/live-sessions?appId=${app.id}`).catch(() => []),
        apiFetch<{ inboundBytes: number; outboundBytes: number; requestsCount: number }[]>(`/api/_stats/bandwidth?appId=${app.id}`).catch(() => []),
      ])
      return { app, metrics: metrics.current, periodic, liveCount: live.length, bw }
    }),
  )

  let evSum = 0
  let usrSum = 0
  let sesSum = 0
  let liveSum = 0
  let bwBytes = 0
  let bwReqs = 0
  const seriesMap = new Map<string, { sessions: number; events: number }>()
  const appUsage: { id: string; name: string; events: number }[] = []

  for (const r of results) {
    evSum += r.metrics.events || 0
    usrSum += Math.round(r.metrics.dailyUsers || 0)
    sesSum += r.metrics.sessions || 0
    liveSum += r.liveCount
    for (const b of r.bw) {
      bwBytes += (b.inboundBytes || 0) + (b.outboundBytes || 0)
      bwReqs += b.requestsCount || 0
    }
    appUsage.push({ id: r.app.id, name: r.app.name, events: r.metrics.events || 0 })
    for (const pt of r.periodic) {
      const cur = seriesMap.get(pt.period) || { sessions: 0, events: 0 }
      cur.sessions += pt.sessions || 0
      cur.events += pt.events || 0
      seriesMap.set(pt.period, cur)
    }
  }

  totalEvents.value = evSum
  totalUsers.value = usrSum
  totalSessions.value = sesSum
  liveSessionsCount.value = liveSum
  totalBandwidthBytes.value = bwBytes
  totalRequests.value = bwReqs
  perApp.value = appUsage.sort((a, b) => b.events - a.events)

  const sorted = Array.from(seriesMap.entries()).sort(([a], [b]) => a.localeCompare(b))
  await nextTick()
  renderChart(sorted)
}

function renderChart(entries: [string, { sessions: number; events: number }][]) {
  if (!chartCanvas.value) return
  chartInstance?.destroy()
  chartInstance = new Chart(chartCanvas.value, {
    type: 'line',
    data: {
      labels: entries.map(([p]) =>
        new Date(p).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      ),
      datasets: [
        {
          label: 'Eventos',
          data: entries.map(([, v]) => v.events),
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.14)',
          tension: 0.3,
          fill: false,
        },
        {
          label: 'Sessões',
          data: entries.map(([, v]) => v.sessions),
          borderColor: '#60a5fa',
          backgroundColor: 'rgba(96, 165, 250, 0.08)',
          tension: 0.3,
          fill: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#94a3b8' } } },
      scales: {
        x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.08)' } },
        y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.08)' }, beginAtZero: true },
      },
    },
  })
}

watch([() => store.apps.length, period, chartMode], loadUnified)
onMounted(loadUnified)
useAutoRefresh(loadUnified, 30_000)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Visão geral unificada</h1>
        <p class="text-sm text-muted-foreground">
          Consolidação em tempo real de {{ store.apps.length }} aplicativos e serviços.
        </p>
      </div>
      <select v-model="period" class="rounded-lg border border-border bg-card px-3 py-1.5 text-xs">
        <option value="24h">Últimas 24 horas</option>
        <option value="7d">Últimos 7 dias</option>
        <option value="30d">Últimos 30 dias</option>
      </select>
    </div>

    <!-- 5 Cards de KPI -->
    <div class="grid grid-cols-2 lg:grid-cols-5 gap-4">
      <div class="rounded-xl border border-border bg-card p-4">
        <div class="text-2xl font-bold">{{ formatBytes(totalBandwidthBytes) }} <span class="text-sm font-normal text-muted-foreground">{{ totalRequests }} reqs</span></div>
        <div class="text-sm text-muted-foreground mt-1">Banda Total (API)</div>
      </div>
      <div class="rounded-xl border border-border bg-card p-4">
        <div class="text-2xl font-bold">{{ totalEvents.toLocaleString('pt-BR') }}</div>
        <div class="text-sm text-muted-foreground mt-1">Requisições / Eventos</div>
      </div>
      <div class="rounded-xl border border-border bg-card p-4">
        <div class="text-2xl font-bold">{{ totalUsers.toLocaleString('pt-BR') }}</div>
        <div class="text-sm text-muted-foreground mt-1">Usuários diários</div>
      </div>
      <div class="rounded-xl border border-border bg-card p-4">
        <div class="text-2xl font-bold">{{ totalSessions.toLocaleString('pt-BR') }}</div>
        <div class="text-sm text-muted-foreground mt-1">Sessões</div>
      </div>
      <div class="rounded-xl border border-border bg-card p-4">
        <div class="text-2xl font-bold">{{ liveSessionsCount }} <span class="text-sm font-normal text-muted-foreground">agora</span></div>
        <div class="text-sm text-muted-foreground mt-1">Sessões ao vivo</div>
      </div>
    </div>

    <!-- Gráfico + Consumo por aplicativo -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="lg:col-span-2 rounded-xl border border-border bg-card p-5 space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-semibold">
            {{ chartMode === 'bandwidth' ? 'Banda ao longo do tempo' : 'Atividade ao longo do tempo' }}
          </h2>
          <div class="flex gap-1 rounded-lg bg-secondary p-0.5 text-xs">
            <button @click="chartMode = 'bandwidth'" :class="chartMode === 'bandwidth' ? 'bg-card text-foreground' : 'text-muted-foreground'" class="px-2.5 py-1 rounded-md">Banda</button>
            <button @click="chartMode = 'activity'" :class="chartMode === 'activity' ? 'bg-card text-foreground' : 'text-muted-foreground'" class="px-2.5 py-1 rounded-md">Atividade</button>
          </div>
        </div>
        <div v-if="chartMode === 'bandwidth' && totalBandwidthBytes === 0" class="h-64 flex items-center justify-center text-xs text-muted-foreground">
          Aguardando tráfego de API para exibir o consumo de banda por hora.
        </div>
        <div v-else-if="chartMode === 'activity' && totalEvents === 0" class="h-64 flex items-center justify-center text-xs text-muted-foreground">
          Nenhum evento registrado no período.
        </div>
        <div v-else class="h-64">
          <canvas ref="chartCanvas" />
        </div>
      </div>

      <div class="rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-semibold">Consumo por aplicativo</h2>
          <span class="text-xs text-muted-foreground">Eventos</span>
        </div>
        <div v-if="perApp.filter((i) => i.events > 0).length === 0" class="py-12 text-center text-xs text-muted-foreground">
          Nenhum evento registrado no período.
        </div>
        <div v-else class="space-y-2">
          <button
            v-for="item in perApp.filter((i) => i.events > 0).slice(0, 8)"
            :key="item.id"
            @click="router.push(`/${item.id}/analytics`)"
            class="w-full text-left space-y-1 p-1.5 -mx-1.5 rounded-lg hover:bg-secondary/60 transition cursor-pointer"
          >
            <div class="flex items-center justify-between text-sm">
              <span class="font-medium truncate">{{ item.name }}</span>
              <span class="font-mono text-muted-foreground">{{ item.events }}</span>
            </div>
            <div class="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
              <div
                class="h-full bg-blue-500 rounded-full"
                :style="{ width: `${Math.min(100, totalEvents ? (item.events / Math.max(1, perApp[0]?.events || 1)) * 100 : 0)}%` }"
              />
            </div>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, nextTick, computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useAppStore } from '../stores/app'
import { apiFetch, buildQuery } from '../lib/api'
import { formatDuration } from '../lib/format'
import { getCountryFlagUrl, getCountryName } from '../lib/countries'
import { getAppCategory } from '../lib/app-categories'
import { useAutoRefresh } from '../lib/useAutoRefresh'
import { Chart, registerables } from 'chart.js'
import {
  extractChampionship,
  hasStreamingTelemetry,
  isChannelPropertyKey,
  isMatchTitle,
  isSportsChannel,
  isValidMediaTitle,
  isVoleiText,
} from '../lib/sports-classifier'
import {
  AlertTriangle,
  Eye,
  RefreshCw,
  Activity,
  Trophy,
  Film,
  Tv,
  Smartphone,
  HelpCircle,
} from 'lucide-vue-next'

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
interface EngagementStats {
  sessions: number
  events: number
  bouncedSessions: number
  viewsPerVisit: number
  bounceRate: number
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
interface DeviceItem {
  name: string
  devices: number
  sessions: number
  events: number
}
interface PropItem {
  stringKey: string
  stringValue: string
  events: number
}

const metrics = ref<KeyMetrics | null>(null)
const engagement = ref<EngagementStats | null>(null)
const errorsCount = ref(0)
const trafficSources = ref<TopItem[]>([])
const topCountries = ref<TopItem[]>([])
const topOs = ref<TopItem[]>([])
const devicesDetailed = ref<DeviceItem[]>([])
const topEvents = ref<TopItem[]>([])
const topVersions = ref<TopItem[]>([])
const allProps = ref<PropItem[]>([])

const sportsTab = ref<'Campeonatos' | 'Partidas' | 'Vôlei' | 'Canais de Jogos'>('Campeonatos')
const vodTab = ref<'Top Séries' | 'Top Filmes' | 'Top Canais'>('Top Séries')

// formatDuration importado de ../lib/format (Xh Ym)

function calcGrowth(curr: number, prev: number) {
  if (!prev) return curr > 0 ? '+100%' : '0%'
  const pct = Math.round(((curr - prev) / prev) * 100)
  return `${pct >= 0 ? '+' : ''}${pct}%`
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

async function loadDashboard() {
  const appId = store.selectedApp?.id
  if (!appId) return
  loading.value = true
  try {
    const qs = buildQuery({ appId, ...dateRange() })
    const [m, eng, src, co, os, dev, ev, ver, errs, props, per] = await Promise.all([
      apiFetch<KeyMetrics>(`/api/_stats/metrics${qs}`).catch(() => null),
      apiFetch<EngagementStats>(`/api/_stats/engagement${qs}`).catch(() => null),
      apiFetch<TopItem[]>(`/api/_stats/traffic-sources${qs}`).catch(() => []),
      apiFetch<TopItem[]>(`/api/_stats/top-countries${qs}`).catch(() => []),
      apiFetch<TopItem[]>(`/api/_stats/top-operatingsystems${qs}`).catch(() => []),
      apiFetch<DeviceItem[]>(`/api/_stats/top-devices-detailed${qs}`).catch(() => []),
      apiFetch<TopItem[]>(`/api/_stats/top-events${qs}`).catch(() => []),
      apiFetch<TopItem[]>(`/api/_stats/top-appversions${qs}`).catch(() => []),
      apiFetch<unknown[]>(`/api/v0/apps/${appId}/errors`).catch(() => []),
      apiFetch<PropItem[]>(`/api/_stats/top-props${qs}`).catch(() => []),
      apiFetch<PeriodicPoint[]>(`/api/_stats/periodic${qs}`).catch(() => []),
    ])
    metrics.value = m
    engagement.value = eng
    trafficSources.value = src
    topCountries.value = co
    topOs.value = os
    devicesDetailed.value = dev
    topEvents.value = ev
    topVersions.value = ver
    errorsCount.value = Array.isArray(errs) ? errs.length : 0
    allProps.value = Array.isArray(props) ? props : []

    await nextTick()
    renderAreaChart(per)
  } finally {
    loading.value = false
  }
}

const showStreamingWidgets = computed(() => {
  const app = store.selectedApp
  if (!app) return false
  return hasStreamingTelemetry(getAppCategory(app), app.name, allProps.value, topEvents.value)
})

const sportsFiltered = computed(() => {
  const grouped = new Map<string, number>()
  for (const r of allProps.value) {
    const k = (r.stringKey || '').toLowerCase().trim()
    const v = (r.stringValue || '').trim()
    if (!isValidMediaTitle(v)) continue
    let label: string | null = null

    if (sportsTab.value === 'Campeonatos') {
      if (k === 'campeonato' || k === 'liga' || k === 'torneio') label = v
      else if (isChannelPropertyKey(k)) label = extractChampionship(v)
    } else if (sportsTab.value === 'Partidas') {
      if (k === 'partida' || k === 'jogo' || k === 'confronto') label = v
      else if (isChannelPropertyKey(k) && isMatchTitle(v) && !isVoleiText(v)) label = v
    } else if (sportsTab.value === 'Vôlei') {
      const isVoleiKey = k === 'vôlei' || k === 'volei' || k === 'superliga' || k === 'vnl'
      if (isVoleiKey || ((k === 'partida' || k === 'jogo' || k === 'campeonato' || isChannelPropertyKey(k)) && isVoleiText(v))) {
        label = v
      }
    } else {
      const isSportsKey = ['canal transmissão', 'canal transmissao', 'canal de jogo', 'canal jogo', 'canal do jogo'].includes(k)
      if (isSportsKey || (isChannelPropertyKey(k) && isSportsChannel(v))) {
        label = v
      }
    }

    if (label) grouped.set(label, (grouped.get(label) || 0) + Number(r.events || 0))
  }
  return Array.from(grouped.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([stringValue, events]) => ({ stringValue, events }))
})

const vodFiltered = computed(() => {
  const grouped = new Map<string, number>()
  for (const r of allProps.value) {
    const k = (r.stringKey || '').toLowerCase().trim()
    let v = (r.stringValue || '').trim()
    if (!isValidMediaTitle(v)) continue
    let match = false

    if (vodTab.value === 'Top Séries') {
      if (['título da série', 'titulo da serie', 'nome da série', 'nome da serie', 'série', 'serie', '🍿 série'].includes(k)) {
        v = v
          .replace(/^(s\d+e\d+|t\d+e\d+|ep\d+|temp\s*\d+\s*ep\s*\d+)\s*[-:]*\s*/i, '')
          .replace(/\s*[-:]*\s*(s\d+\s*e\d+|t\d+\s*e\d+|ep\d+|temp\s*\d+|episódio\s*\d+).*$/i, '')
          .replace(/(\(\d{4}\))\s*\1+/g, '$1')
          .trim()
        match = true
      }
    } else if (vodTab.value === 'Top Filmes') {
      if (['título do filme', 'titulo do filme', 'nome do filme', 'filme', '🎬 filme', 'título', 'titulo'].includes(k)) {
        match = true
      }
    } else {
      if (['canal', 'nome do canal', '📺 canal'].includes(k) && !isMatchTitle(v) && !isSportsChannel(v)) {
        match = true
      }
    }

    if (match && v) grouped.set(v, (grouped.get(v) || 0) + Number(r.events || 0))
  }
  return Array.from(grouped.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([stringValue, events]) => ({ stringValue, events }))
})

function renderAreaChart(rows: PeriodicPoint[]) {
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
          label: 'Usuários Diários',
          data: rows.map((r) => r.users),
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.14)',
          fill: true,
          tension: 0.25,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: '#64748b' }, grid: { color: 'rgba(148,163,184,0.08)' } },
        y: { ticks: { color: '#64748b' }, grid: { color: 'rgba(148,163,184,0.08)' }, beginAtZero: true },
      },
    },
  })
}

watch([() => store.selectedApp?.id, period], loadDashboard)
onMounted(loadDashboard)
useAutoRefresh(loadDashboard, 15_000)
</script>

<template>
  <div class="space-y-5">
    <!-- Cabeçalho Painel -->
    <div class="flex flex-wrap items-center justify-between gap-4">
      <h1 class="text-2xl font-bold tracking-tight">Painel</h1>
      <div class="flex items-center gap-2">
        <select v-model="period" class="rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium">
          <option value="24h">Últimas 24 horas</option>
          <option value="7d">Últimos 7 dias</option>
          <option value="30d">Últimos 30 dias</option>
        </select>
      </div>
    </div>

    <!-- Linha 1: Erros Críticos + Engajamento + Fontes de Tráfego -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div class="lg:col-span-3 rounded-xl border border-border bg-card p-5 flex flex-col justify-between">
        <div class="flex items-center justify-between text-sm font-semibold text-muted-foreground uppercase">
          <span>Erros Críticos</span>
          <AlertTriangle class="w-4 h-4 text-muted-foreground" />
        </div>
        <div class="py-3">
          <span class="text-3xl font-bold">{{ errorsCount }}</span>
          <span class="text-sm text-muted-foreground ml-1.5">fatais no período</span>
        </div>
        <RouterLink
          :to="`/${store.selectedApp?.id}/errors`"
          class="text-sm text-blue-400 hover:underline font-medium"
        >
          Ver detalhes →
        </RouterLink>
      </div>

      <div class="lg:col-span-4 rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-center justify-between text-sm font-semibold text-muted-foreground uppercase">
          <span>Engajamento</span>
          <HelpCircle
            class="w-4 h-4 text-muted-foreground/70 cursor-help"
            title="Views/Visita = média de eventos por sessão. Taxa de Rejeição = % de sessões com apenas 1 evento."
          />
        </div>
        <div class="grid grid-cols-3 gap-2">
          <div class="rounded-lg border border-border bg-background/40 p-3">
            <div class="flex items-center gap-1 text-xs text-muted-foreground uppercase">
              <Eye class="w-3.5 h-3.5" /> Views / Visita
            </div>
            <div class="text-xl font-bold text-blue-400 mt-1">
              {{ (engagement?.viewsPerVisit || 0).toFixed(2) }}
            </div>
          </div>
          <div class="rounded-lg border border-border bg-background/40 p-3">
            <div class="flex items-center gap-1 text-xs text-muted-foreground uppercase">
              <RefreshCw class="w-3.5 h-3.5" /> Taxa de Rejeição
            </div>
            <div class="text-xl font-bold text-emerald-400 mt-1">
              {{ (engagement?.bounceRate || 0).toFixed(1) }}%
            </div>
          </div>
          <div class="rounded-lg border border-border bg-background/40 p-3">
            <div class="flex items-center gap-1 text-xs text-muted-foreground uppercase">
              <Activity class="w-3.5 h-3.5" /> Sessões
            </div>
            <div class="text-xl font-bold mt-1">{{ engagement?.sessions || 0 }}</div>
          </div>
        </div>
      </div>

      <div class="lg:col-span-5 rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-base font-semibold inline-flex items-center gap-1.5">
            Fontes de Tráfego
            <HelpCircle
              class="w-4 h-4 text-muted-foreground/70 cursor-help"
              title="Origem do acesso baseada no Referrer/UTM. Acessos diretos ou sem cabeçalho Referrer (apps/bookmarks) entram como Direto."
            />
          </span>
          <span class="text-sm text-muted-foreground">Sessões</span>
        </div>
        <div v-if="trafficSources.length === 0" class="text-sm text-muted-foreground py-3">
          Sem fontes registradas no período.
        </div>
        <div v-else class="space-y-2">
          <div
            v-for="src in trafficSources.slice(0, 4)"
            :key="src.name"
            class="flex items-center justify-between rounded-md bg-blue-600/80 text-white px-3.5 py-2 text-sm font-medium"
          >
            <span class="truncate">{{ src.name }}</span>
            <span>{{ Math.round(src.value) }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Linha 2: 4 KPIs + Gráfico de Área Azul -->
    <div class="rounded-xl border border-border bg-card overflow-hidden">
      <div class="grid grid-cols-2 lg:grid-cols-4 border-b border-border divide-y lg:divide-y-0 lg:divide-x divide-border">
        <div class="p-4 border-t-2 border-t-blue-500">
          <div class="text-xs font-semibold text-muted-foreground uppercase">Usuários Diários</div>
          <div class="text-3xl font-bold mt-1">{{ Math.round(metrics?.current.dailyUsers || 0).toLocaleString('pt-BR') }}</div>
          <div class="text-sm text-emerald-400 mt-0.5">
            ↗ {{ calcGrowth(metrics?.current.dailyUsers || 0, metrics?.previous.dailyUsers || 0) }}
          </div>
        </div>
        <div class="p-4">
          <div class="text-xs font-semibold text-muted-foreground uppercase">Sessões</div>
          <div class="text-3xl font-bold mt-1">{{ (metrics?.current.sessions || 0).toLocaleString('pt-BR') }}</div>
          <div class="text-sm text-emerald-400 mt-0.5">
            ↗ {{ calcGrowth(metrics?.current.sessions || 0, metrics?.previous.sessions || 0) }}
          </div>
        </div>
        <div class="p-4">
          <div class="text-xs font-semibold text-muted-foreground uppercase">Eventos</div>
          <div class="text-3xl font-bold mt-1">{{ (metrics?.current.events || 0).toLocaleString('pt-BR') }}</div>
          <div class="text-xs text-emerald-400 mt-0.5">
            ↗ {{ calcGrowth(metrics?.current.events || 0, metrics?.previous.events || 0) }}
          </div>
        </div>
        <div class="p-4">
          <div class="text-xs font-semibold text-muted-foreground uppercase">Duração Média</div>
          <div class="text-3xl font-bold mt-1">{{ formatDuration(metrics?.current.durationSeconds || 0) }}</div>
          <div class="text-sm text-emerald-400 mt-0.5">
            ↗ {{ calcGrowth(metrics?.current.durationSeconds || 0, metrics?.previous.durationSeconds || 0) }}
          </div>
        </div>
      </div>
      <div class="p-4 h-64">
        <canvas ref="chartCanvas" />
      </div>
    </div>

    <!-- Linha 3: Países + Sistemas Operacionais -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div class="rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold">Países</h3>
          <span class="text-sm text-muted-foreground">Sessões</span>
        </div>
        <div v-if="topCountries.length === 0" class="text-sm text-muted-foreground py-4">Sem dados de países.</div>
        <div v-else class="space-y-2">
          <div
            v-for="c in topCountries.slice(0, 6)"
            :key="c.name"
            class="flex items-center justify-between rounded-md bg-blue-950/70 border border-blue-800/40 px-3.5 py-2 text-sm"
          >
            <span class="font-medium inline-flex items-center gap-2">
              <img
                v-if="getCountryFlagUrl(c.name)"
                :src="getCountryFlagUrl(c.name)"
                class="w-4 h-4 rounded-full object-cover shrink-0"
                :alt="getCountryName(c.name)"
              />
              <span>{{ getCountryName(c.name) }}</span>
            </span>
            <span class="font-mono text-muted-foreground">{{ Math.round(c.value) }}</span>
          </div>
        </div>
      </div>

      <div class="rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold">Sistemas Operacionais</h3>
          <span class="text-sm text-muted-foreground">Sessões</span>
        </div>
        <div v-if="topOs.length === 0" class="text-sm text-muted-foreground py-4">Sem dados de SO.</div>
        <div v-else class="space-y-2">
          <div
            v-for="os in topOs.slice(0, 6)"
            :key="os.name"
            class="flex items-center justify-between rounded-md bg-blue-950/70 border border-blue-800/40 px-3.5 py-2 text-sm"
          >
            <span class="font-medium">{{ os.name }}</span>
            <span class="font-mono text-muted-foreground">{{ Math.round(os.value) }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Linha 4: Dispositivos (Por modelo) + Top Campeonatos & Jogos ao Vivo (somente APK Streaming) -->
    <div class="grid grid-cols-1 gap-4" :class="showStreamingWidgets ? 'lg:grid-cols-2' : ''">
      <div class="rounded-xl border border-border bg-card p-5 space-y-3 overflow-x-auto">
        <div class="flex items-center justify-between">
          <h3
            class="text-base font-semibold flex items-center gap-1.5 cursor-help"
            title="Modelos agrupados com normalização de nome. &quot;Dispositivos&quot; usa o identificador de instalação enviado pelo app quando disponível; caso contrário, o hash anônimo diário (IP + user-agent), que pode contar o mesmo aparelho mais de uma vez em dias diferentes."
          >
            <Smartphone class="w-4 h-4 text-blue-400" /> Dispositivos
            <HelpCircle class="w-4 h-4 text-muted-foreground/70" />
          </h3>
          <span class="text-sm text-muted-foreground">Por modelo</span>
        </div>
        <table class="w-full text-sm">
          <thead class="text-muted-foreground text-xs">
            <tr>
              <th class="text-left py-1.5 font-normal">Modelo</th>
              <th class="text-right py-1.5 font-normal">Dispositivos</th>
              <th class="text-right py-1.5 font-normal">Sessões</th>
              <th class="text-right py-1.5 font-normal">Eventos</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border/50">
            <tr v-if="devicesDetailed.length === 0">
              <td colspan="4" class="py-4 text-center text-muted-foreground">Sem dispositivos no período.</td>
            </tr>
            <tr v-for="d in devicesDetailed.slice(0, 8)" :key="d.name">
              <td class="py-2 font-medium truncate max-w-[200px]">
                <span class="inline-flex items-center gap-2">
                  <Tv v-if="/tv|expressluck|tcl|roku|stick|fire/i.test(d.name)" class="w-4 h-4 text-blue-400 shrink-0" />
                  <Smartphone v-else class="w-4 h-4 text-blue-400 shrink-0" />
                  <span class="truncate">{{ d.name }}</span>
                </span>
              </td>
              <td class="py-2 text-right font-mono">{{ d.devices }}</td>
              <td class="py-2 text-right font-mono">
                <span class="inline-block rounded bg-blue-600/80 text-white px-2 py-0.5 text-xs font-semibold">{{ d.sessions }}</span>
              </td>
              <td class="py-2 text-right font-mono">{{ d.events }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="showStreamingWidgets" class="rounded-xl border border-border bg-card p-5 space-y-3">
        <h3 class="text-base font-semibold flex items-center gap-1.5"><Trophy class="w-4 h-4 text-blue-400" /> Top Campeonatos &amp; Jogos ao Vivo</h3>
        <div class="flex flex-wrap gap-1.5 text-sm">
          <button
            v-for="tab in (['Campeonatos', 'Partidas', 'Vôlei', 'Canais de Jogos'] as const)"
            :key="tab"
            @click="sportsTab = tab"
            class="px-3 py-1.5 rounded-md transition"
            :class="sportsTab === tab ? 'bg-blue-600 text-white' : 'bg-secondary text-muted-foreground hover:text-foreground'"
          >
            {{ tab }}
          </button>
        </div>
        <div v-if="sportsFiltered.length === 0" class="text-sm text-muted-foreground py-6 text-center">
          Nenhum dado registrado para {{ sportsTab }}.
        </div>
        <div v-else class="space-y-1.5 text-sm">
          <div v-for="item in sportsFiltered" :key="item.stringValue" class="flex justify-between py-1.5 border-b border-border/40">
            <span class="truncate pr-2">{{ item.stringValue }}</span>
            <span class="font-mono text-muted-foreground">{{ item.events }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Linha 5: Top Filmes, Séries & TV (somente APK Streaming) + Eventos + Versões do App -->
    <div class="grid grid-cols-1 gap-4" :class="showStreamingWidgets ? 'lg:grid-cols-2' : ''">
      <div v-if="showStreamingWidgets" class="rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold flex items-center gap-1.5"><Film class="w-4 h-4 text-blue-400" /> Top Filmes, Séries &amp; TV</h3>
          <span class="text-sm text-muted-foreground">Visualizações</span>
        </div>
        <div class="flex flex-wrap gap-1.5 text-sm">
          <button
            v-for="tab in (['Top Séries', 'Top Filmes', 'Top Canais'] as const)"
            :key="tab"
            @click="vodTab = tab"
            class="px-3 py-1.5 rounded-md transition"
            :class="vodTab === tab ? 'bg-blue-600 text-white' : 'bg-secondary text-muted-foreground hover:text-foreground'"
          >
            {{ tab }}
          </button>
        </div>
        <div v-if="vodFiltered.length === 0" class="text-sm text-muted-foreground py-6 text-center">
          <Tv class="w-4 h-4 inline mr-1" /> Sem reproduções registradas em {{ vodTab }}.
        </div>
        <div v-else class="space-y-1.5 text-sm">
          <div v-for="item in vodFiltered" :key="item.stringValue" class="flex justify-between rounded-md bg-blue-950/60 px-3.5 py-2">
            <span class="truncate pr-2">{{ item.stringValue }}</span>
            <span class="font-mono">{{ item.events }}</span>
          </div>
        </div>
      </div>

      <div class="space-y-4">
        <div class="rounded-xl border border-border bg-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-semibold">Eventos</h3>
            <span class="text-sm text-muted-foreground">Total</span>
          </div>
          <div v-if="topEvents.length === 0" class="text-sm text-muted-foreground">Sem eventos no período.</div>
          <div v-else class="space-y-1.5 text-sm">
            <div
              v-for="ev in topEvents.slice(0, 6)"
              :key="ev.name"
              class="flex items-center justify-between rounded-md bg-blue-950/70 border border-blue-800/40 px-3.5 py-2"
            >
              <span class="truncate">{{ ev.name }}</span>
              <span class="font-mono">{{ Math.round(ev.value) }}</span>
            </div>
          </div>
        </div>

        <div class="rounded-xl border border-border bg-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-semibold">Versões do App</h3>
            <span class="text-sm text-muted-foreground">Sessões</span>
          </div>
          <div v-if="topVersions.length === 0" class="text-sm text-muted-foreground">Sem versões registradas.</div>
          <div v-else class="space-y-1.5 text-sm">
            <div
              v-for="v in topVersions.slice(0, 5)"
              :key="v.name"
              class="flex items-center justify-between rounded-md bg-blue-950/70 border border-blue-800/40 px-3.5 py-2"
            >
              <span>{{ v.name }}</span>
              <span class="font-mono">{{ Math.round(v.value) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

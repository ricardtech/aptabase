<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue'
import { useAutoRefresh } from '../lib/useAutoRefresh'
import { apiFetch } from '../lib/api'
import { AlertTriangle, CheckCircle, Clock, Database, Plus, Trash2 } from 'lucide-vue-next'
import Chart from 'chart.js/auto'

interface Monitor {
  id: number
  name: string
  kind: string
  target: string
  threshold: number
  intervalSeconds: number
  enabled: boolean
  lastStatus: string
  lastCheckedAt?: string | null
  lastError?: string | null
}

interface DbHealth {
  name: string
  engine: string
  endpoint: string
  status: string
  latencyMs: number
}

interface MonitorHistoryItem {
  id: number
  checkedAt: string
  status: string
  detail?: string | null
}

const monitors = ref<Monitor[]>([])
const databases = ref<DbHealth[]>([])
const selectedMonitor = ref<Monitor | null>(null)
const history = ref<MonitorHistoryItem[]>([])
const historyRange = ref<'12h' | '24h' | '7d' | '30d'>('24h')
const loading = ref(false)
const showForm = ref(false)
const name = ref('')
const target = ref('')
const intervalSeconds = ref(300)
const chartCanvas = ref<HTMLCanvasElement | null>(null)
let chartInstance: Chart | null = null

const firing = computed(() => monitors.value.filter((m) => m.lastStatus === 'falha').length)
const ok = computed(() => monitors.value.filter((m) => m.lastStatus === 'ok').length)
const unknown = computed(() => monitors.value.length - firing.value - ok.value)

const filteredHistory = computed(() => {
  const hoursMap = { '12h': 12, '24h': 24, '7d': 168, '30d': 720 }
  const cutoff = Date.now() - hoursMap[historyRange.value] * 3600_000
  return history.value.filter((h) => new Date(h.checkedAt).getTime() >= cutoff)
})

function renderHistoryChart() {
  if (!chartCanvas.value) return
  chartInstance?.destroy()
  const ordered = [...filteredHistory.value].reverse()
  chartInstance = new Chart(chartCanvas.value, {
    type: 'line',
    data: {
      labels: ordered.map((h) =>
        new Date(h.checkedAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
      ),
      datasets: [
        {
          label: 'Disponibilidade (1 = OK, 0 = Falha)',
          data: ordered.map((h) => (h.status === 'ok' ? 1 : 0)),
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.14)',
          borderWidth: 2,
          fill: true,
          stepped: true,
          pointRadius: 3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#9ca3af', maxTicksLimit: 8 } },
        y: { min: 0, max: 1.1, ticks: { stepSize: 1, color: '#9ca3af' }, grid: { color: 'rgba(255,255,255,0.06)' } },
      },
    },
  })
}

async function selectMonitor(m: Monitor) {
  selectedMonitor.value = m
  history.value = await apiFetch<MonitorHistoryItem[]>(`/api/monitors/${m.id}/history`)
  await nextTick()
  renderHistoryChart()
}

async function load() {
  loading.value = true
  try {
    const [mList, dbList] = await Promise.all([
      apiFetch<Monitor[]>('/api/monitors'),
      apiFetch<DbHealth[]>('/api/monitors/databases').catch(() => [] as DbHealth[]),
    ])
    monitors.value = mList
    databases.value = dbList
    const active = selectedMonitor.value
      ? mList.find((x) => x.id === selectedMonitor.value?.id) || mList[0] || null
      : mList[0] || null
    if (active) {
      await selectMonitor(active)
    }
  } finally {
    loading.value = false
  }
}

async function addMonitor() {
  if (!name.value.trim() || !target.value.trim()) return
  await apiFetch('/api/monitors', {
    method: 'POST',
    body: JSON.stringify({
      name: name.value.trim(),
      kind: 'http',
      target: target.value.trim(),
      intervalSeconds: intervalSeconds.value,
      enabled: true,
    }),
  })
  name.value = ''
  target.value = ''
  showForm.value = false
  await load()
}

async function removeMonitor(id: number) {
  await apiFetch(`/api/monitors/${id}`, { method: 'DELETE' })
  if (selectedMonitor.value?.id === id) selectedMonitor.value = null
  await load()
}

function formatChecked(val?: string | null) {
  if (!val) return 'Nunca verificado'
  const d = new Date(val)
  return Number.isNaN(d.getTime()) ? 'Nunca verificado' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

onMounted(load)
useAutoRefresh(load, 60_000)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Monitores</h1>
        <p class="text-sm text-muted-foreground">Acompanhamento de endpoints HTTP, saúde dos bancos gerenciados e histórico de disponibilidade.</p>
      </div>
      <button
        @click="showForm = !showForm"
        class="inline-flex items-center gap-1.5 rounded-lg bg-primary text-white text-sm font-medium px-4 py-2"
      >
        <Plus class="w-4 h-4" /> Novo monitor
      </button>
    </div>

    <form v-if="showForm" @submit.prevent="addMonitor" class="rounded-xl border border-border bg-card p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
      <input v-model="name" placeholder="Nome do monitor" class="rounded-lg border border-input bg-background px-3 py-2 text-sm" />
      <input v-model="target" placeholder="https://api.exemplo.com/health" class="md:col-span-2 rounded-lg border border-input bg-background px-3 py-2 text-sm" />
      <button type="submit" class="rounded-lg bg-primary text-white text-sm font-medium px-4 py-2">Salvar</button>
    </form>

    <!-- Saúde dos Bancos Gerenciados (PostgreSQL, ClickHouse, Redis) -->
    <div class="rounded-2xl border border-border bg-card p-5 space-y-4">
      <div class="flex items-center gap-2">
        <Database class="w-5 h-5 text-primary" />
        <span class="text-base font-semibold">Bancos de Dados Gerenciados (Endpoints TLS)</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div v-for="db in databases" :key="db.name" class="rounded-xl border border-border bg-background/50 p-4 space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-semibold">{{ db.name }}</span>
            <span
              class="rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase"
              :class="db.status === 'ok' ? 'bg-emerald-500/15 text-emerald-400' : db.status === 'desativado' ? 'bg-secondary text-muted-foreground' : 'bg-primary/15 text-primary'"
            >
              {{ db.status === 'ok' ? 'OK' : db.status }}
            </span>
          </div>
          <div class="text-xs text-muted-foreground">{{ db.engine }}</div>
          <div class="flex items-center justify-between text-xs font-mono text-muted-foreground pt-1 border-t border-border/60">
            <span class="truncate">{{ db.endpoint }}</span>
            <span class="text-foreground font-semibold shrink-0 ml-2">{{ db.latencyMs }} ms</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Status geral (1:1 com MonitorsPage.tsx) -->
    <div class="rounded-2xl border border-border bg-card p-5 space-y-4">
      <div class="flex items-center gap-2">
        <AlertTriangle class="w-5 h-5 text-primary" />
        <span class="text-base font-semibold">Status dos monitores</span>
      </div>
      <div class="grid grid-cols-3 gap-3">
        <div class="rounded-lg bg-secondary/60 px-3 py-3 text-center">
          <span class="text-sm font-medium text-primary">Com falha</span>
          <span class="block text-2xl font-bold mt-1">{{ firing }}</span>
        </div>
        <div class="rounded-lg bg-secondary/60 px-3 py-3 text-center">
          <span class="text-sm font-medium text-emerald-400">Saudáveis</span>
          <span class="block text-2xl font-bold mt-1">{{ ok }}</span>
        </div>
        <div class="rounded-lg bg-secondary/60 px-3 py-3 text-center">
          <span class="text-sm font-medium text-muted-foreground">Sem verificação</span>
          <span class="block text-2xl font-bold mt-1">{{ unknown }}</span>
        </div>
      </div>
    </div>

    <!-- Histórico & Gráfico de Monitor Selecionado (estilo Appwrite Monitors) -->
    <div v-if="selectedMonitor" class="rounded-2xl border border-border bg-card p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div class="flex items-center gap-2">
            <span class="text-base font-bold">{{ selectedMonitor.name }}</span>
            <span
              class="rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase"
              :class="selectedMonitor.lastStatus === 'ok' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-primary/15 text-primary'"
            >
              {{ selectedMonitor.lastStatus === 'ok' ? 'OK' : selectedMonitor.lastStatus || 'pendente' }}
            </span>
          </div>
          <div class="text-xs font-mono text-muted-foreground mt-0.5">{{ selectedMonitor.target }}</div>
        </div>
        <div class="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
          <button
            v-for="r in (['12h', '24h', '7d', '30d'] as const)"
            :key="r"
            @click="historyRange = r; renderHistoryChart()"
            class="rounded-md px-2.5 py-1 font-medium transition"
            :class="historyRange === r ? 'bg-primary text-white' : 'text-muted-foreground hover:text-foreground'"
          >
            {{ r }}
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
        <div class="rounded-lg border border-border bg-background/40 p-3">
          <div class="text-xs text-muted-foreground">Último status</div>
          <div class="font-semibold mt-0.5">{{ selectedMonitor.lastStatus === 'ok' ? 'Operacional (OK)' : selectedMonitor.lastStatus || 'Sem dados' }}</div>
        </div>
        <div class="rounded-lg border border-border bg-background/40 p-3">
          <div class="text-xs text-muted-foreground">Última verificação</div>
          <div class="font-semibold mt-0.5">{{ formatChecked(selectedMonitor.lastCheckedAt) }}</div>
        </div>
        <div class="rounded-lg border border-border bg-background/40 p-3">
          <div class="text-xs text-muted-foreground">Intervalo / Severidade</div>
          <div class="font-semibold mt-0.5">A cada {{ selectedMonitor.intervalSeconds }}s · Crítico</div>
        </div>
      </div>

      <div class="h-52">
        <div v-if="filteredHistory.length === 0" class="h-full flex items-center justify-center text-sm text-muted-foreground">
          Sem histórico registrado para esta janela.
        </div>
        <canvas v-else ref="chartCanvas" />
      </div>
    </div>

    <!-- Verificações configuradas -->
    <div class="rounded-2xl border border-border bg-card overflow-hidden">
      <div class="px-4 py-3 border-b border-border">
        <h3 class="text-base font-bold">Verificações configuradas</h3>
      </div>
      <div v-if="monitors.length === 0" class="p-6 text-center text-sm text-muted-foreground">
        {{ loading ? 'Carregando monitores...' : 'Nenhum monitor cadastrado.' }}
      </div>
      <div v-else class="divide-y divide-border">
        <div
          v-for="m in monitors"
          :key="m.id"
          @click="selectMonitor(m)"
          class="p-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-secondary/30 transition"
          :class="selectedMonitor?.id === m.id ? 'bg-secondary/25' : ''"
        >
          <div class="flex items-start gap-3 min-w-0">
            <CheckCircle v-if="m.lastStatus === 'ok'" class="w-4 h-4 text-emerald-400 shrink-0 mt-1" />
            <AlertTriangle v-else-if="m.lastStatus === 'falha'" class="w-4 h-4 text-primary shrink-0 mt-1" />
            <Clock v-else class="w-4 h-4 text-muted-foreground shrink-0 mt-1" />
            <div class="min-w-0">
              <div class="font-medium text-sm">{{ m.name }}</div>
              <div class="text-xs font-mono text-muted-foreground truncate">{{ m.target }}</div>
              <div class="text-xs text-muted-foreground mt-0.5">
                Última verificação: {{ formatChecked(m.lastCheckedAt) }}
                <span v-if="m.lastError" class="text-primary ml-2">· {{ m.lastError }}</span>
              </div>
            </div>
          </div>
          <button @click.stop="removeMonitor(m.id)" class="p-2 text-muted-foreground hover:text-destructive">
            <Trash2 class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

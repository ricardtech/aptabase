<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useAppStore } from '../stores/app'
import { apiFetch, buildQuery } from '../lib/api'
import { AlertTriangle, ArrowDown, CheckCircle2, Plus, Sparkles, Trash2, Users } from 'lucide-vue-next'

interface TopEvent {
  name: string
  value: number
}

const store = useAppStore()
const period = ref<'24h' | '7d' | '30d'>('24h')
const windowLabel = ref<'24 Horas' | '7 Dias' | '30 Dias'>('24 Horas')
const events = ref<TopEvent[]>([])
const selectedSteps = ref<string[]>([])

async function load() {
  const appId = store.selectedApp?.id
  if (!appId) return
  const to = new Date()
  const hours = period.value === '24h' ? 24 : period.value === '7d' ? 24 * 7 : 24 * 30
  const from = new Date(to.getTime() - hours * 3600_000)
  events.value = await apiFetch<TopEvent[]>(
    `/api/_stats/top-events${buildQuery({
      appId,
      dateFrom: from.toISOString(),
      dateTo: to.toISOString(),
    })}`,
  ).catch(() => [])

  if (selectedSteps.value.length === 0 && events.value.length >= 2) {
    selectedSteps.value = events.value.slice(0, 2).map((e) => e.name)
  }
}

function applyQuickSuggestion() {
  if (events.value.length >= 2) {
    selectedSteps.value = events.value.slice(0, 2).map((e) => e.name)
  }
}

function addStep() {
  const next = events.value.find((e) => !selectedSteps.value.includes(e.name))?.name || events.value[0]?.name || ''
  if (next) selectedSteps.value.push(next)
}

function removeStep(idx: number) {
  if (selectedSteps.value.length <= 2) return
  selectedSteps.value.splice(idx, 1)
}

const stepsData = computed(() => {
  const map = new Map(events.value.map((e) => [e.name, Math.round(e.value || 0)]))
  let prev = 0
  let first = 1
  return selectedSteps.value.map((name, idx) => {
    const raw = map.get(name) || 0
    const count = idx === 0 ? raw : Math.min(prev, raw)
    if (idx === 0) first = Math.max(1, count)
    const totalConversion = Number(((count / first) * 100).toFixed(1))
    const stepConversion = idx === 0 ? 100 : prev > 0 ? Number(((count / prev) * 100).toFixed(1)) : 0
    const dropRate = idx === 0 ? 0 : Number((100 - stepConversion).toFixed(1))
    prev = count
    return { name, count, totalConversion, stepConversion, dropRate }
  })
})

const biggestDrop = computed(() => {
  const drops = stepsData.value.slice(1).filter((s) => s.dropRate > 0)
  if (drops.length === 0) return null
  return drops.reduce((a, b) => (b.dropRate > a.dropRate ? b : a))
})

watch([() => store.selectedApp?.id, period], load)
onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Funis de Conversão</h1>
        <p class="text-sm text-muted-foreground">
          Analise passo a passo a retenção, conversão e abandono entre os eventos do seu aplicativo
        </p>
      </div>
      <select v-model="period" class="rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium">
        <option value="24h">Últimas 24 horas</option>
        <option value="7d">Últimos 7 dias</option>
        <option value="30d">Últimos 30 dias</option>
      </select>
    </div>

    <!-- 4 Cards de Métricas (1:1 com FunnelsPage.tsx) -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="rounded-xl border border-border bg-card p-5 space-y-2">
        <div class="flex items-center justify-between text-sm text-muted-foreground">
          <span>Taxa Geral de Conversão</span>
          <span class="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center text-xs font-bold">%</span>
        </div>
        <div class="flex items-baseline gap-2">
          <span class="text-3xl font-bold">{{ stepsData.length >= 2 ? `${stepsData[stepsData.length - 1].totalConversion.toFixed(1)}%` : '0.0%' }}</span>
          <span class="text-xs text-muted-foreground">do 1º ao último passo</span>
        </div>
      </div>

      <div class="rounded-xl border border-border bg-card p-5 space-y-2">
        <div class="flex items-center justify-between text-sm text-muted-foreground">
          <span>Entradas no Funil</span>
          <span class="w-7 h-7 rounded-lg bg-blue-500/15 text-blue-400 flex items-center justify-center"><Users class="w-4 h-4" /></span>
        </div>
        <div class="flex items-baseline gap-2">
          <span class="text-3xl font-bold">{{ stepsData.length > 0 ? stepsData[0].count.toLocaleString('pt-BR') : 0 }}</span>
          <span class="text-xs text-muted-foreground">iniciaram o fluxo</span>
        </div>
      </div>

      <div class="rounded-xl border border-border bg-card p-5 space-y-2">
        <div class="flex items-center justify-between text-sm text-muted-foreground">
          <span>Fluxos Concluídos</span>
          <span class="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center"><CheckCircle2 class="w-4 h-4" /></span>
        </div>
        <div class="flex items-baseline gap-2">
          <span class="text-3xl font-bold">{{ stepsData.length >= 2 ? stepsData[stepsData.length - 1].count.toLocaleString('pt-BR') : 0 }}</span>
          <span class="text-xs text-muted-foreground">atingiram a meta final</span>
        </div>
      </div>

      <div class="rounded-xl border border-border bg-card p-5 space-y-2">
        <div class="flex items-center justify-between text-sm text-muted-foreground">
          <span>Maior Abandono</span>
          <span class="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center"><AlertTriangle class="w-4 h-4" /></span>
        </div>
        <div class="text-sm font-medium mt-2">
          {{ biggestDrop ? `${biggestDrop.name} (-${biggestDrop.dropRate}%)` : 'Nenhum abandono' }}
        </div>
      </div>
    </div>

    <!-- Definição das Etapas do Funil -->
    <div class="rounded-xl border border-border bg-card p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-semibold">Definição das Etapas do Funil</h2>
          <p class="text-xs text-muted-foreground">Escolha os eventos na ordem em que o usuário deve realizá-los</p>
        </div>
        <div class="flex items-center gap-2 text-sm">
          <span class="text-muted-foreground">Janela de Conversão:</span>
          <select v-model="windowLabel" class="rounded-lg border border-border bg-background px-3 py-1.5 text-sm">
            <option>24 Horas</option>
            <option>7 Dias</option>
            <option>30 Dias</option>
          </select>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2 text-xs">
        <span class="inline-flex items-center gap-1 text-amber-400 font-medium">
          <Sparkles class="w-3.5 h-3.5" /> Sugestões Rápidas:
        </span>
        <button
          @click="applyQuickSuggestion"
          class="rounded-full border border-border bg-secondary px-3 py-1 font-medium hover:bg-secondary/80"
        >
          Fluxo Principal ({{ store.selectedApp?.name || 'App' }})
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          v-for="(_stepName, idx) in selectedSteps"
          :key="idx"
          class="rounded-xl border border-border bg-background/40 p-4 space-y-3"
        >
          <div class="flex items-center justify-between">
            <span class="inline-flex items-center gap-2 text-sm font-semibold">
              <span class="w-5 h-5 rounded-full bg-blue-600/20 text-blue-400 text-xs flex items-center justify-center">{{ idx + 1 }}</span>
              Etapa {{ idx + 1 }}
            </span>
            <button
              v-if="selectedSteps.length > 2"
              @click="removeStep(idx)"
              class="text-muted-foreground hover:text-destructive"
              title="Remover etapa"
            >
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
          <select v-model="selectedSteps[idx]" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
            <option v-for="e in events" :key="e.name" :value="e.name">{{ e.name }}</option>
          </select>
        </div>

        <button
          @click="addStep"
          class="rounded-xl border border-dashed border-border hover:border-blue-500/60 p-4 flex flex-col items-center justify-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition min-h-[104px]"
        >
          <Plus class="w-4 h-4" />
          <span>Adicionar Etapa</span>
        </button>
      </div>
    </div>

    <!-- Progressão de Usuários por Etapa -->
    <div class="rounded-xl border border-border bg-card p-5 space-y-4">
      <h2 class="text-base font-semibold">Progressão de Usuários por Etapa</h2>
      <div v-if="stepsData.length === 0" class="text-sm text-muted-foreground py-6 text-center">
        Sem eventos suficientes para calcular funis neste período.
      </div>
      <div v-else class="space-y-3">
        <template v-for="(step, idx) in stepsData" :key="`${step.name}-${idx}`">
          <div v-if="idx > 0" class="flex items-center gap-2 pl-4 text-xs text-muted-foreground">
            <ArrowDown class="w-3.5 h-3.5" />
            <span>{{ step.stepConversion.toFixed(1) }}% continuaram</span>
          </div>
          <div class="rounded-xl border border-border bg-background/40 p-4 space-y-2.5">
            <div class="flex items-center justify-between text-sm">
              <span class="font-semibold inline-flex items-center gap-2">
                <span class="w-6 h-6 rounded-full bg-blue-600/20 text-blue-400 text-xs flex items-center justify-center">{{ idx + 1 }}</span>
                {{ step.name }}
              </span>
              <span class="font-mono">
                <strong>{{ step.count.toLocaleString('pt-BR') }}</strong>
                <span class="text-muted-foreground ml-1">usuários</span>
                <span class="text-blue-400 font-semibold ml-2">{{ step.totalConversion.toFixed(1) }}%</span>
              </span>
            </div>
            <div class="h-3 rounded-full bg-secondary overflow-hidden">
              <div
                class="h-full rounded-full bg-gradient-to-r from-blue-600 to-purple-600 transition-all"
                :style="{ width: `${step.totalConversion}%` }"
              />
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- Detalhamento Numérico do Funil -->
    <div class="rounded-xl border border-border bg-card overflow-x-auto">
      <div class="px-5 py-4 border-b border-border">
        <h2 class="text-base font-semibold">Detalhamento Numérico do Funil</h2>
      </div>
      <table class="w-full text-sm text-left">
        <thead class="border-b border-border text-xs text-muted-foreground">
          <tr>
            <th class="px-5 py-3">Etapa</th>
            <th class="px-5 py-3">Evento</th>
            <th class="px-5 py-3 text-right">Usuários Únicos</th>
            <th class="px-5 py-3 text-right">Conversão da Etapa</th>
            <th class="px-5 py-3 text-right">Taxa de Abandono</th>
            <th class="px-5 py-3 text-right">Conversão Total</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          <tr v-for="(step, idx) in stepsData" :key="`tbl-${idx}`">
            <td class="px-5 py-3 text-muted-foreground font-mono">#{{ idx + 1 }}</td>
            <td class="px-5 py-3 font-semibold">{{ step.name }}</td>
            <td class="px-5 py-3 text-right font-mono">{{ step.count.toLocaleString('pt-BR') }}</td>
            <td class="px-5 py-3 text-right font-mono text-emerald-400">{{ step.stepConversion }}%</td>
            <td class="px-5 py-3 text-right font-mono text-muted-foreground">{{ step.dropRate.toFixed(1) }}%</td>
            <td class="px-5 py-3 text-right font-mono text-blue-400 font-semibold">{{ step.totalConversion.toFixed(1) }}%</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

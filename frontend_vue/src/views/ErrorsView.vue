<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useAppStore } from '../stores/app'
import { apiFetch } from '../lib/api'

interface ErrorItem {
  errorId: string
  timestamp: string
  errorType: string
  errorMessage: string
  platform: string
  osName: string
  appVersion: string
  severity: string
}

const store = useAppStore()
const errors = ref<ErrorItem[]>([])
const loading = ref(false)
const periodFilter = ref('24h')
const osFilter = ref('')
const typeFilter = ref('')
const severityFilter = ref('')

async function load() {
  const appId = store.selectedApp?.id
  if (!appId) return
  loading.value = true
  try {
    errors.value = await apiFetch<ErrorItem[]>(`/api/v0/apps/${appId}/errors`)
  } finally {
    loading.value = false
  }
}

const availableOs = computed(() => Array.from(new Set(errors.value.map((e) => e.osName).filter(Boolean))))
const availableTypes = computed(() => Array.from(new Set(errors.value.map((e) => e.errorType).filter(Boolean))))

const filteredErrors = computed(() => {
  return errors.value.filter((e) => {
    if (osFilter.value && e.osName !== osFilter.value) return false
    if (typeFilter.value && e.errorType !== typeFilter.value) return false
    if (severityFilter.value && e.severity !== severityFilter.value) return false
    return true
  })
})

watch(() => store.selectedApp?.id, load)
onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <div>
      <h1 class="text-2xl font-bold tracking-tight">Erros e Falhas</h1>
      <p class="text-sm text-muted-foreground">Rastreie e depure erros, falhas e exceções do seu aplicativo</p>
    </div>

    <!-- Barra de Filtros (1:1 Print Erros e Falhas) -->
    <div class="flex flex-wrap items-center gap-3 text-sm">
      <span class="text-muted-foreground font-medium">Filtros:</span>
      <label class="flex items-center gap-2">
        <span class="text-muted-foreground">Período:</span>
        <select v-model="periodFilter" class="rounded-lg border border-border bg-card px-3 py-2 text-sm">
          <option value="24h">Últimas 24 horas</option>
          <option value="7d">Últimos 7 dias</option>
          <option value="30d">Últimos 30 dias</option>
        </select>
      </label>

      <label class="flex items-center gap-2">
        <span class="text-muted-foreground">SO:</span>
        <select v-model="osFilter" class="rounded-lg border border-border bg-card px-3 py-2 text-sm">
          <option value="">Selecionar SO</option>
          <option v-for="os in availableOs" :key="os" :value="os">{{ os }}</option>
        </select>
      </label>

      <label class="flex items-center gap-2">
        <span class="text-muted-foreground">Tipo de Erro:</span>
        <select v-model="typeFilter" class="rounded-lg border border-border bg-card px-3 py-2 text-sm">
          <option value="">Todos os Tipos</option>
          <option v-for="t in availableTypes" :key="t" :value="t">{{ t }}</option>
        </select>
      </label>

      <label class="flex items-center gap-2">
        <span class="text-muted-foreground">Severidade:</span>
        <select v-model="severityFilter" class="rounded-lg border border-border bg-card px-3 py-2 text-sm">
          <option value="">Todas</option>
          <option value="error">Error</option>
          <option value="fatal">Fatal</option>
          <option value="warning">Warning</option>
        </select>
      </label>
    </div>

    <div v-if="filteredErrors.length === 0" class="rounded-xl border border-border bg-card p-12 text-center space-y-1.5">
      <div class="text-base font-semibold">{{ loading ? 'Carregando...' : 'Nenhum Dado' }}</div>
      <p class="text-sm text-muted-foreground">Não há dados disponíveis para o período ou filtros selecionados.</p>
    </div>

    <div v-else class="rounded-xl border border-border bg-card overflow-x-auto">
      <table class="w-full text-sm text-left">
        <thead class="border-b border-border text-xs text-muted-foreground uppercase">
          <tr>
            <th class="px-4 py-3">Data</th>
            <th class="px-4 py-3">Tipo</th>
            <th class="px-4 py-3">Mensagem</th>
            <th class="px-4 py-3">Plataforma / Versão</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          <tr v-for="err in filteredErrors" :key="err.errorId" class="hover:bg-secondary/40">
            <td class="px-4 py-3 text-sm whitespace-nowrap">{{ new Date(err.timestamp).toLocaleString('pt-BR') }}</td>
            <td class="px-4 py-3 font-mono text-sm text-destructive">{{ err.errorType }}</td>
            <td class="px-4 py-3 max-w-md truncate">{{ err.errorMessage }}</td>
            <td class="px-4 py-3 text-sm text-muted-foreground">{{ err.osName || err.platform }} · v{{ err.appVersion }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

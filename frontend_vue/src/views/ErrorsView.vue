<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { X, Copy, Check, ExternalLink, ChevronLeft, ChevronRight, AlertTriangle, Trash2 } from 'lucide-vue-next'
import { useAppStore } from '../stores/app'
import { apiFetch } from '../lib/api'

interface ErrorItem {
  errorId: string
  timestamp: string
  errorType: string
  errorMessage: string
  stackTrace?: string
  platform: string
  osName: string
  osVersion?: string
  appVersion: string
  sdkVersion?: string
  sessionId?: string
  severity: string
  kind?: string
}

const router = useRouter()
const store = useAppStore()
const errors = ref<ErrorItem[]>([])
const loading = ref(false)
const periodFilter = ref<'24h' | '7d' | '30d'>('24h')
const osFilter = ref('')
const typeFilter = ref('')
const severityFilter = ref('')
const page = ref(1)
const pageSize = 25

const selectedError = ref<ErrorItem | null>(null)
const detailLoading = ref(false)
const clearing = ref(false)
const copiedField = ref('')

async function clearAllErrors() {
  const appId = store.selectedApp?.id
  if (!appId || clearing.value) return
  if (!window.confirm('Tem certeza que deseja limpar todos os erros e falhas deste aplicativo no ClickHouse?')) return
  clearing.value = true
  try {
    await apiFetch(`/api/v0/apps/${appId}/errors`, { method: 'DELETE' })
    errors.value = []
    selectedError.value = null
  } finally {
    clearing.value = false
  }
}

async function load() {
  const appId = store.selectedApp?.id
  if (!appId) return
  loading.value = true
  try {
    errors.value = await apiFetch<ErrorItem[]>(`/api/v0/apps/${appId}/errors`)
    page.value = 1
  } finally {
    loading.value = false
  }
}

async function openError(err: ErrorItem) {
  selectedError.value = err
  const appId = store.selectedApp?.id
  if (!appId || !err.errorId) return
  detailLoading.value = true
  try {
    const full = await apiFetch<ErrorItem>(`/api/v0/apps/${appId}/errors/${encodeURIComponent(err.errorId)}`)
    if (full && full.errorId) {
      selectedError.value = full
    }
  } catch {
    // Mantém os dados já carregados na listagem se o detalhe pontual falhar
  } finally {
    detailLoading.value = false
  }
}

function closeError() {
  selectedError.value = null
}

function goToSession(sessionId?: string) {
  const appId = store.selectedApp?.id
  if (!appId || !sessionId) return
  closeError()
  router.push(`/${appId}/live/${encodeURIComponent(sessionId)}`)
}

async function copyText(field: string, value: string) {
  try {
    await navigator.clipboard.writeText(value)
    copiedField.value = field
    setTimeout(() => {
      if (copiedField.value === field) copiedField.value = ''
    }, 1800)
  } catch {
    // Clipboard indisponível em contexto sem foco
  }
}

function severityBadgeClass(sev?: string): string {
  const s = (sev || '').toLowerCase()
  if (s === 'fatal' || s === 'critical') return 'bg-red-500/15 text-red-400 border-red-500/30'
  if (s === 'warning' || s === 'warn') return 'bg-amber-500/15 text-amber-400 border-amber-500/30'
  return 'bg-rose-500/15 text-rose-400 border-rose-500/30'
}

function formatOsLabel(e: ErrorItem): string {
  const base = e.osName || e.platform || 'Desconhecido'
  const osVer = (e.osVersion || '').trim()
  const appVer = (e.appVersion || '').trim()
  const osFull = osVer ? `${base} ${osVer}` : base
  return appVer ? `${osFull} · v${appVer}` : osFull
}

const availableOs = computed(() => Array.from(new Set(errors.value.map((e) => e.osName).filter(Boolean))))
const availableTypes = computed(() => Array.from(new Set(errors.value.map((e) => e.errorType).filter(Boolean))))

const filteredErrors = computed(() => {
  const nowMs = Date.now()
  const windowMs =
    periodFilter.value === '30d'
      ? 30 * 24 * 3600 * 1000
      : periodFilter.value === '7d'
        ? 7 * 24 * 3600 * 1000
        : 24 * 3600 * 1000

  return errors.value.filter((e) => {
    const ts = Date.parse(e.timestamp)
    if (!Number.isNaN(ts) && nowMs - ts > windowMs) return false
    if (osFilter.value && e.osName !== osFilter.value) return false
    if (typeFilter.value && e.errorType !== typeFilter.value) return false
    if (severityFilter.value && (e.severity || '').toLowerCase() !== severityFilter.value.toLowerCase()) return false
    return true
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredErrors.value.length / pageSize)))
const paginatedErrors = computed(() => {
  const start = (page.value - 1) * pageSize
  return filteredErrors.value.slice(start, start + pageSize)
})

watch([periodFilter, osFilter, typeFilter, severityFilter], () => {
  page.value = 1
})

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape' && selectedError.value) {
    closeError()
  }
}

watch(() => store.selectedApp?.id, load)
onMounted(() => {
  load()
  window.addEventListener('keydown', onKeyDown)
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
})
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Erros e Falhas</h1>
        <p class="text-sm text-muted-foreground">Rastreie e depure erros, falhas e exceções do seu aplicativo — clique em qualquer ocorrência para ver os detalhes completos</p>
      </div>
      <button
        v-if="errors.length > 0"
        @click="clearAllErrors"
        :disabled="clearing"
        class="inline-flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-sm font-medium text-destructive transition hover:bg-destructive/20 disabled:opacity-50"
      >
        <Trash2 class="h-4 w-4" />
        {{ clearing ? 'Limpando...' : 'Limpar Erros' }}
      </button>
    </div>

    <!-- Barra de Filtros -->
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

    <div v-else class="rounded-xl border border-border bg-card overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="border-b border-border text-xs text-muted-foreground uppercase">
            <tr>
              <th class="px-4 py-3">Data</th>
              <th class="px-4 py-3">Tipo</th>
              <th class="px-4 py-3">Severidade</th>
              <th class="px-4 py-3">Mensagem</th>
              <th class="px-4 py-3">Plataforma / Versão</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr
              v-for="err in paginatedErrors"
              :key="err.errorId"
              class="hover:bg-secondary/50 cursor-pointer transition-colors"
              @click="openError(err)"
            >
              <td class="px-4 py-3 text-sm whitespace-nowrap">{{ new Date(err.timestamp).toLocaleString('pt-BR') }}</td>
              <td class="px-4 py-3 font-mono text-sm text-destructive">{{ err.errorType || 'Erro' }}</td>
              <td class="px-4 py-3">
                <span class="inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium uppercase" :class="severityBadgeClass(err.severity)">
                  {{ err.severity || 'error' }}
                </span>
              </td>
              <td class="px-4 py-3 max-w-md truncate text-foreground" :title="err.errorMessage">{{ err.errorMessage }}</td>
              <td class="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">{{ formatOsLabel(err) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="totalPages > 1" class="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-muted-foreground">
        <span>Mostrando {{ (page - 1) * pageSize + 1 }}–{{ Math.min(page * pageSize, filteredErrors.length) }} de {{ filteredErrors.length }} erros</span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 hover:bg-secondary disabled:opacity-40"
            :disabled="page <= 1"
            @click="page--"
          >
            <ChevronLeft class="h-4 w-4" /> Anterior
          </button>
          <span>Página {{ page }} de {{ totalPages }}</span>
          <button
            type="button"
            class="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 hover:bg-secondary disabled:opacity-40"
            :disabled="page >= totalPages"
            @click="page++"
          >
            Próxima <ChevronRight class="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>

    <!-- Modal de Detalhes Completos do Erro -->
    <div
      v-if="selectedError"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      @click.self="closeError"
    >
      <div class="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl">
        <div class="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-border bg-card px-6 py-4">
          <div class="space-y-1 min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <AlertTriangle class="h-5 w-5 text-destructive shrink-0" />
              <span class="font-mono text-base font-bold text-destructive break-all">{{ selectedError.errorType || 'Erro' }}</span>
              <span class="inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium uppercase" :class="severityBadgeClass(selectedError.severity)">
                {{ selectedError.severity || 'error' }}
              </span>
              <span v-if="selectedError.kind" class="rounded-md bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
                {{ selectedError.kind }}
              </span>
            </div>
            <p class="text-xs text-muted-foreground">
              {{ new Date(selectedError.timestamp).toLocaleString('pt-BR') }} · ID: <span class="font-mono">{{ selectedError.errorId }}</span>
            </p>
          </div>
          <button
            type="button"
            class="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label="Fechar detalhes"
            @click="closeError"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <div class="p-6 space-y-5">
          <div v-if="detailLoading" class="text-xs text-muted-foreground">Atualizando detalhes completos...</div>

          <!-- Metadados do Dispositivo e Sessão -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div class="rounded-lg border border-border bg-background/50 p-3">
              <div class="text-xs text-muted-foreground">Plataforma / SO</div>
              <div class="font-medium mt-0.5">{{ selectedError.osName || selectedError.platform || '—' }} {{ selectedError.osVersion || '' }}</div>
            </div>
            <div class="rounded-lg border border-border bg-background/50 p-3">
              <div class="text-xs text-muted-foreground">Versão do App</div>
              <div class="font-medium mt-0.5">v{{ selectedError.appVersion || '—' }}</div>
            </div>
            <div class="rounded-lg border border-border bg-background/50 p-3">
              <div class="text-xs text-muted-foreground">SDK</div>
              <div class="font-mono text-xs font-medium mt-1">{{ selectedError.sdkVersion || '—' }}</div>
            </div>
            <div class="rounded-lg border border-border bg-background/50 p-3">
              <div class="text-xs text-muted-foreground">Sessão</div>
              <div class="font-mono text-xs truncate mt-1" :title="selectedError.sessionId">{{ selectedError.sessionId || '—' }}</div>
            </div>
          </div>

          <!-- Mensagem Completa -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <h3 class="text-sm font-semibold">Mensagem Completa</h3>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-secondary"
                @click="copyText('message', selectedError.errorMessage)"
              >
                <Check v-if="copiedField === 'message'" class="h-3.5 w-3.5 text-emerald-400" />
                <Copy v-else class="h-3.5 w-3.5" />
                {{ copiedField === 'message' ? 'Copiado' : 'Copiar' }}
              </button>
            </div>
            <pre class="whitespace-pre-wrap break-words rounded-xl border border-border bg-background p-4 text-sm text-foreground font-sans leading-relaxed">{{ selectedError.errorMessage || 'Sem mensagem detalhada.' }}</pre>
          </div>

          <!-- Stack Trace -->
          <div v-if="selectedError.stackTrace" class="space-y-2">
            <div class="flex items-center justify-between">
              <h3 class="text-sm font-semibold">Stack Trace</h3>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-secondary"
                @click="copyText('stack', selectedError.stackTrace || '')"
              >
                <Check v-if="copiedField === 'stack'" class="h-3.5 w-3.5 text-emerald-400" />
                <Copy v-else class="h-3.5 w-3.5" />
                {{ copiedField === 'stack' ? 'Copiado' : 'Copiar Stack' }}
              </button>
            </div>
            <pre class="max-h-72 overflow-auto rounded-xl border border-border bg-background p-4 font-mono text-xs text-muted-foreground leading-relaxed">{{ selectedError.stackTrace }}</pre>
          </div>
          <div v-else class="rounded-xl border border-border/60 bg-background/40 p-4 text-xs text-muted-foreground">
            Nenhum stack trace foi enviado para esta ocorrência.
          </div>

          <!-- Ações -->
          <div class="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-border">
            <button
              v-if="selectedError.sessionId"
              type="button"
              class="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
              @click="goToSession(selectedError.sessionId)"
            >
              <ExternalLink class="h-4 w-4" />
              Ver Sessão na Linha do Tempo
            </button>
            <button
              type="button"
              class="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-secondary"
              @click="closeError"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

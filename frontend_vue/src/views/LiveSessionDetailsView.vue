<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiFetch, buildQuery } from '../lib/api'
import { formatDuration } from '../lib/format'
import { getCountryFlagUrl, getCountryName } from '../lib/countries'
import { useAutoRefresh } from '../lib/useAutoRefresh'
import { ArrowLeft, Clock, Globe, Layers, Monitor, Smartphone, Sparkles, Tv, User } from 'lucide-vue-next'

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
  userName?: string | null
  eventsName: string[]
  eventsTimestamp: string[]
  eventsStringProps: string[]
}

const route = useRoute()
const router = useRouter()
const details = ref<SessionDetails | null>(null)
const loading = ref(false)
const bottomEl = ref<HTMLElement | null>(null)

const PROP_KEY_LABELS: Record<string, string> = {
  install_id: 'ID de Instalação',
  client_ip: 'IP do Cliente',
  user_id: 'ID do Usuário',
  device_id: 'Código do Dispositivo',
  app_version: 'Versão do App',
  os_name: 'Sistema Operacional',
  os_version: 'Versão do SO',
  device_model: 'Modelo',
  'Stream URL': 'URL da Transmissão',
  stream_url: 'URL da Transmissão',
  classificacao: 'Classificação',
  dispositivo: 'Dispositivo',
  ping: 'Ping',
  tipo_rede: 'Tipo de Rede',
  upload_medido: 'Upload Medido',
  upload_status: 'Status de Upload',
  is_4k_capable: 'Suporta 4K',
}

const PROP_VALUE_LABELS: Record<string, string> = {
  Live: 'Ao Vivo',
  live: 'Ao Vivo',
  Unknown: 'Desconhecido',
  unknown: 'Desconhecido',
  true: 'Sim',
  false: 'Não',
  nao_executado: 'Não executado',
}

function parseProps(raw?: string): Array<[string, string]> {
  if (!raw || raw === '{}') return []
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>
    return Object.entries(obj).map(([k, v]) => {
      const key = PROP_KEY_LABELS[k.trim()] || k
      const rawVal = String(v ?? '')
      const val = PROP_VALUE_LABELS[rawVal.trim()] || rawVal
      return [key, val]
    })
  } catch {
    return []
  }
}

function parseUtcDate(raw?: string): Date {
  if (!raw) return new Date(NaN)
  const s = raw.trim()
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(s)) {
    return new Date(s.replace(' ', 'T') + 'Z')
  }
  return new Date(s)
}

const orderedEvents = computed(() => {
  if (!details.value) return []
  return details.value.eventsName
    .map((name, i) => {
      const tsRaw = details.value!.eventsTimestamp[i] || ''
      const date = parseUtcDate(tsRaw)
      return {
        name,
        tsRaw,
        timeMs: Number.isNaN(date.getTime()) ? 0 : date.getTime(),
        propsRaw: details.value!.eventsStringProps[i] || '',
      }
    })
    .sort((a, b) => a.timeMs - b.timeMs)
})

const resolvedUserName = computed(() => {
  if (details.value?.userName) return details.value.userName
  for (const ev of orderedEvents.value) {
    for (const [k, v] of parseProps(ev.propsRaw)) {
      if (['usuário', 'usuario', 'username', 'user', 'login'].includes(k.toLowerCase())) {
        if (v) return v
      }
    }
  }
  return details.value?.id || ''
})

function deltaFromPrev(idx: number): string {
  if (idx === 0) return ''
  const t0 = orderedEvents.value[idx - 1]?.timeMs || 0
  const t1 = orderedEvents.value[idx]?.timeMs || 0
  if (!t0 || !t1) return ''
  const diffSec = Math.max(0, Math.round((t1 - t0) / 1000))
  return `${formatDuration(diffSec)} depois`
}

function scrollToBottom() {
  const maxY = Math.max(
    document.documentElement.scrollHeight,
    document.body.scrollHeight,
  )
  window.scrollTo(0, maxY)
  bottomEl.value?.scrollIntoView({ behavior: 'auto', block: 'end' })
}

async function load() {
  const appId = String(route.params.id || '')
  const sessionId = String(route.params.sessionId || '')
  if (!appId || !sessionId) return
  const isInitial = !details.value
  if (isInitial) loading.value = true
  try {
    const fresh = await apiFetch<SessionDetails>(
      `/api/_stats/live-session-details${buildQuery({ appId, sessionId })}`,
    )
    const changed =
      !details.value ||
      fresh.eventsName.length !== details.value.eventsName.length ||
      fresh.duration !== details.value.duration
    if (changed) {
      details.value = fresh
      await nextTick()
      requestAnimationFrame(() => {
        scrollToBottom()
        window.setTimeout(scrollToBottom, 50)
      })
    } else if (isInitial) {
      await nextTick()
      scrollToBottom()
    }
  } finally {
    loading.value = false
  }
}

watch(() => route.params.sessionId, load)
onMounted(load)
useAutoRefresh(load, 60_000)
</script>

<template>
  <div class="space-y-6">
    <div class="sticky top-0 z-20 flex flex-wrap items-start justify-between gap-4 bg-background/95 backdrop-blur py-3 border-b border-border/50">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Linha do Tempo da Sessão</h1>
        <p class="text-sm text-muted-foreground mt-0.5">{{ resolvedUserName }}</p>
      </div>
      <button
        @click="router.back()"
        class="inline-flex items-center gap-2 rounded-lg border border-border bg-card hover:bg-secondary px-3.5 py-2 text-sm font-medium shrink-0"
      >
        <ArrowLeft class="w-4 h-4" /> Voltar
      </button>
    </div>

    <div v-if="loading" class="text-sm text-muted-foreground py-12 text-center">Carregando linha do tempo...</div>
    <div v-else-if="!details" class="text-sm text-muted-foreground py-12 text-center">Sessão não encontrada.</div>
    <template v-else>
      <!-- Cabeçalho 1:1 com SessionHeaderCard.tsx -->
      <div class="space-y-2 text-sm text-muted-foreground">
        <div class="flex items-center gap-2">
          <Layers class="w-4 h-4 shrink-0" />
          <span>Versão do App {{ details.appVersion || '—' }}</span>
        </div>
        <div class="flex items-center gap-2">
          <User class="w-4 h-4 shrink-0" />
          <span>{{ new Date(details.startedAt).toLocaleString('pt-BR') }}</span>
        </div>
        <div class="flex flex-wrap items-center gap-6">
          <span class="inline-flex items-center gap-2">
            <Clock class="w-4 h-4 shrink-0" /> {{ formatDuration(details.duration) }}
          </span>
          <span class="inline-flex items-center gap-2">
            <img
              v-if="getCountryFlagUrl(details.countryCode)"
              :src="getCountryFlagUrl(details.countryCode)"
              class="w-4 h-4 rounded-full object-cover shrink-0"
              :alt="getCountryName(details.countryCode)"
            />
            <Globe v-else class="w-4 h-4 shrink-0" />
            <span>{{ [details.regionName, getCountryName(details.countryCode)].filter(Boolean).join(' · ') }}</span>
          </span>
        </div>
        <div class="flex flex-wrap items-center gap-6">
          <span class="inline-flex items-center gap-2">
            <Sparkles class="w-4 h-4 shrink-0" /> {{ details.eventsCount }} eventos
          </span>
          <span class="inline-flex items-center gap-2">
            <Tv v-if="/tv/i.test(details.osName)" class="w-4 h-4 text-emerald-400 shrink-0" />
            <Smartphone v-else-if="/android|ios/i.test(details.osName)" class="w-4 h-4 text-emerald-400 shrink-0" />
            <Monitor v-else class="w-4 h-4 text-blue-400 shrink-0" />
            <span>{{ details.osName }} {{ details.osVersion }}</span>
          </span>
        </div>
      </div>

      <!-- Linha do Tempo Vertical Ordenada Cronologicamente (Mais antigo -> Mais recente) -->
      <div class="border-l border-border ml-3 pl-6 space-y-5 pt-2">
        <template v-for="(ev, idx) in orderedEvents" :key="`${ev.tsRaw}-${idx}`">
          <div v-if="idx > 0 && deltaFromPrev(idx)" class="flex items-center gap-2 text-xs text-muted-foreground -ml-9">
            <span class="w-6 h-6 rounded-full bg-card border border-border flex items-center justify-center">
              <Clock class="w-3.5 h-3.5" />
            </span>
            <span>{{ deltaFromPrev(idx) }}</span>
          </div>

          <div class="relative space-y-2">
            <span class="absolute -left-[35px] top-1 w-5 h-5 rounded-full bg-card border border-border flex items-center justify-center">
              <User class="w-3 h-3 text-muted-foreground" />
            </span>
            <div class="text-xs text-muted-foreground font-mono">
              {{ parseUtcDate(ev.tsRaw).toLocaleString('pt-BR') }}
            </div>
            <div class="text-base font-semibold text-foreground">{{ ev.name }}</div>
            <div v-if="parseProps(ev.propsRaw).length > 0" class="flex flex-wrap gap-2 pt-1">
              <span
                v-for="[k, v] in parseProps(ev.propsRaw)"
                :key="k"
                class="rounded-md bg-secondary/80 border border-border px-2.5 py-1 text-xs text-muted-foreground"
              >
                {{ k }}: <strong class="text-foreground font-medium">{{ v }}</strong>
              </span>
            </div>
          </div>
        </template>
      </div>
      <div ref="bottomEl" class="h-1" />
    </template>
  </div>
</template>

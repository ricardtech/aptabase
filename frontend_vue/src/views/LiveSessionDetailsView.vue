<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiFetch, buildQuery } from '../lib/api'
import { formatDuration } from '../lib/format'
import { getCountryFlagUrl, getCountryName } from '../lib/countries'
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

function parseProps(raw?: string): Array<[string, string]> {
  if (!raw || raw === '{}') return []
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>
    return Object.entries(obj).map(([k, v]) => [k, String(v ?? '')])
  } catch {
    return []
  }
}

function deltaFromPrev(idx: number): string {
  if (!details.value || idx === 0) return ''
  const t0 = new Date(details.value.eventsTimestamp[idx - 1]).getTime()
  const t1 = new Date(details.value.eventsTimestamp[idx]).getTime()
  if (Number.isNaN(t0) || Number.isNaN(t1)) return ''
  const diffSec = Math.max(0, Math.round((t1 - t0) / 1000))
  return `${formatDuration(diffSec)} depois`
}

async function load() {
  const appId = String(route.params.id || '')
  const sessionId = String(route.params.sessionId || '')
  if (!appId || !sessionId) return
  loading.value = true
  try {
    details.value = await apiFetch<SessionDetails>(
      `/api/_stats/live-session-details${buildQuery({ appId, sessionId })}`,
    )
  } finally {
    loading.value = false
  }
}

watch(() => route.params.sessionId, load)
onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Linha do Tempo da Sessão</h1>
        <p class="text-sm text-muted-foreground mt-0.5">{{ details?.userName || details?.id || '' }}</p>
      </div>
      <button
        @click="router.back()"
        class="inline-flex items-center gap-2 rounded-lg border border-border bg-card hover:bg-secondary px-3.5 py-2 text-sm font-medium"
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

      <!-- Linha do Tempo Vertical com Chips Decodificados -->
      <div class="border-l border-border ml-3 pl-6 space-y-5 pt-2">
        <template v-for="(evName, idx) in details.eventsName" :key="idx">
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
              {{ new Date(details.eventsTimestamp[idx]).toLocaleString('pt-BR') }}
            </div>
            <div class="text-base font-semibold text-foreground">{{ evName }}</div>
            <div v-if="parseProps(details.eventsStringProps[idx]).length > 0" class="flex flex-wrap gap-2 pt-1">
              <span
                v-for="[k, v] in parseProps(details.eventsStringProps[idx])"
                :key="k"
                class="rounded-md bg-secondary/80 border border-border px-2.5 py-1 text-xs text-muted-foreground"
              >
                {{ k }}: <strong class="text-foreground font-medium">{{ v }}</strong>
              </span>
            </div>
          </div>
        </template>
      </div>
    </template>
  </div>
</template>

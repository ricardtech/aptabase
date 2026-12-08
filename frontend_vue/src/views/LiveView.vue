<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import { apiFetch, buildQuery } from '../lib/api'
import { formatDuration } from '../lib/format'
import { getCountryFlagUrl, getCountryName } from '../lib/countries'
import { useAutoRefresh } from '../lib/useAutoRefresh'
import WorldMap, { type GeoPoint } from '../components/world/WorldMap.vue'
import { Clock, Globe, Layers, Monitor, Smartphone, Sparkles, Tv, User } from 'lucide-vue-next'

interface LiveSession {
  id: string
  startedAt: string
  duration: number
  eventsCount: number
  appVersion: string
  countryCode: string
  regionName: string
  osName: string
  osVersion: string
  deviceModel: string
  clientIp?: string | null
  userName?: string | null
}

const store = useAppStore()
const router = useRouter()
const geo = ref<GeoPoint[]>([])
const sessions = ref<LiveSession[]>([])

const totalUsers = computed(() => geo.value.reduce((s, p) => s + (p.users || 0), 0))

async function load() {
  const appId = store.selectedApp?.id
  if (!appId) return
  const qs = buildQuery({ appId })
  const [g, s] = await Promise.all([
    apiFetch<GeoPoint[]>(`/api/_stats/live-geo${qs}`).catch(() => []),
    apiFetch<LiveSession[]>(`/api/_stats/live-sessions${qs}`).catch(() => []),
  ])
  geo.value = g
  sessions.value = s
}

watch(() => store.selectedApp?.id, load)
onMounted(load)
useAutoRefresh(load, 10_000)
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Visualização ao Vivo</h1>
        <p class="text-sm text-muted-foreground">Usuários ativos e sessões nas últimas 2 horas.</p>
      </div>
      <div class="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-sm font-medium text-emerald-400">
        <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        {{ totalUsers }} usuários ativos
      </div>
    </div>

    <div class="rounded-2xl border border-border bg-card p-3">
      <WorldMap :points="geo" />
    </div>

    <!-- Sessões Recentes (1:1 com RecentSessionsList.tsx) -->
    <div class="space-y-4">
      <div>
        <h2 class="text-xl font-bold tracking-tight">Sessões Recentes</h2>
        <p class="text-sm text-muted-foreground">Sessões mais ativas na última hora.</p>
      </div>

      <div v-if="sessions.length === 0" class="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        Nenhuma sessão nas últimas 2 horas.
      </div>
      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <button
          v-for="s in sessions"
          :key="s.id"
          @click="router.push(`/${store.selectedApp?.id}/live/${s.id}`)"
          class="text-left rounded-xl border border-transparent hover:border-border hover:bg-card/60 p-4 transition space-y-2"
        >
          <div class="text-base font-semibold text-blue-400 truncate">
            {{ s.userName || s.id }}
          </div>
          <div class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
            <span class="inline-flex items-center gap-1.5">
              <Layers class="w-4 h-4 shrink-0" /> Versão {{ s.appVersion || '—' }}
            </span>
            <span class="inline-flex items-center gap-1.5">
              <Sparkles class="w-4 h-4 shrink-0" /> {{ s.eventsCount }} eventos
            </span>
            <span class="inline-flex items-center gap-1.5">
              <User class="w-4 h-4 shrink-0" /> {{ new Date(s.startedAt).toLocaleTimeString('pt-BR') }}
            </span>
            <span class="inline-flex items-center gap-1.5">
              <Clock class="w-4 h-4 shrink-0" /> {{ formatDuration(s.duration) }}
            </span>
          </div>
          <div class="text-sm text-muted-foreground flex items-center gap-2 pt-0.5">
            <img
              v-if="getCountryFlagUrl(s.countryCode)"
              :src="getCountryFlagUrl(s.countryCode)"
              class="w-4 h-4 rounded-full object-cover shrink-0"
              :alt="getCountryName(s.countryCode)"
            />
            <Globe v-else class="w-4 h-4 shrink-0" />
            <span class="truncate">{{ [s.regionName, getCountryName(s.countryCode)].filter(Boolean).join(' · ') }}</span>
          </div>
          <div class="text-sm text-muted-foreground flex items-center gap-2">
            <Tv v-if="/tv/i.test(s.osName) || /tv/i.test(s.deviceModel || '')" class="w-4 h-4 text-emerald-400 shrink-0" />
            <Smartphone v-else-if="/android|ios/i.test(s.osName)" class="w-4 h-4 text-emerald-400 shrink-0" />
            <Monitor v-else class="w-4 h-4 text-blue-400 shrink-0" />
            <span>{{ s.osName }} {{ s.osVersion }}</span>
          </div>
          <div class="text-sm text-muted-foreground flex items-center gap-2 truncate">
            <Smartphone class="w-4 h-4 shrink-0" />
            <span class="truncate">{{ s.deviceModel || 'Desconhecido' }}</span>
          </div>
        </button>
      </div>
    </div>
  </div>
</template>

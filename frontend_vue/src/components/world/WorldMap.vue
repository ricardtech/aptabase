<script setup lang="ts">
import { ref, computed } from 'vue'
import worldParts from './worldmapparts.json'
import { projectAbsolute } from './robinson'

export interface GeoPoint {
  users: number
  countryCode: string
  regionName: string
  latitude: number
  longitude: number
}

const props = defineProps<{
  points: GeoPoint[]
}>()

const mapEntries = Object.entries(worldParts as Record<string, string>)
const activeCountry = ref<string | undefined>(undefined)
const maxUsers = computed(() => props.points.reduce((m, p) => Math.max(m, p.users || 0), 1))

function calcRadius(users: number) {
  const minR = 6
  const maxR = 24
  return minR + (users / maxUsers.value) * (maxR - minR)
}

function projectPoint(lat: number, lng: number) {
  const [offsetX, offsetY] =
    lat < 0 && lng <= -10
      ? [-20, 0]
      : lat < 0 && lng >= -10
        ? [0, 0]
        : lat > 0 && lng <= -10
          ? [-25, 10]
          : [-15, 10]
  return projectAbsolute(lat, lng, 2000, 1, offsetX, offsetY)
}

const projected = computed(() =>
  props.points
    .filter((p) => p.latitude !== 0 || p.longitude !== 0)
    .map((p) => ({
      ...p,
      pos: projectPoint(p.latitude, p.longitude),
      r: calcRadius(p.users || 1),
    })),
)
</script>

<template>
  <svg
    id="worldmap"
    viewBox="0 0 2000 857"
    class="w-full h-auto max-w-full text-foreground stroke-background"
    fill="currentColor"
    stroke-width="1"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      v-for="[id, d] in mapEntries"
      :key="id"
      :d="d"
      :opacity="activeCountry && id === activeCountry ? 0.45 : 0.16"
      class="transition-opacity duration-200 hover:opacity-40"
    />

    <g
      v-for="(pt, idx) in projected"
      :key="idx"
      @mouseenter="activeCountry = pt.countryCode"
      @mouseleave="activeCountry = undefined"
    >
      <circle
        :cx="pt.pos.x"
        :cy="pt.pos.y"
        :r="pt.r * 1.6"
        fill="#10b981"
        fill-opacity="0.25"
        stroke="none"
        class="animate-ping"
      />
      <circle
        :cx="pt.pos.x"
        :cy="pt.pos.y"
        :r="pt.r"
        fill="#10b981"
        fill-opacity="0.85"
        stroke="#ffffff"
        stroke-width="1.5"
      >
        <title>{{ pt.countryCode }} {{ pt.regionName ? `· ${pt.regionName}` : '' }}: {{ pt.users }} usuários</title>
      </circle>
    </g>
  </svg>
</template>

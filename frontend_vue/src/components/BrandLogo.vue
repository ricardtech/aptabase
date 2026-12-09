<script setup lang="ts">
defineProps<{
  centered?: boolean
}>()
</script>

<template>
  <div class="inline-flex items-center gap-3" :class="centered ? 'justify-center' : ''">
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      fill="none"
      class="w-10 h-10 shrink-0"
    >
      <defs>
        <linearGradient id="rtBrandGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#2563eb" />
          <stop offset="100%" stop-color="#60a5fa" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="12" fill="url(#rtBrandGrad)" />
      <path
        d="M10 26h6l4-11 5 16 4-9 3 4h6"
        stroke="#ffffff"
        stroke-width="2.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx="37" cy="12" r="2.5" fill="#ffffff" fill-opacity="0.9" />
    </svg>
    <div class="text-left leading-tight">
      <div class="text-base font-bold tracking-tight text-foreground">Ricard Tech</div>
      <div class="text-[10px] font-semibold tracking-[0.14em] text-primary uppercase">
        Telemetria &amp; Analytics
      </div>
    </div>
  </div>
</template>

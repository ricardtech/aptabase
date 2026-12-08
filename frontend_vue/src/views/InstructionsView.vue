<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAppStore } from '../stores/app'
import { Copy, Check, Code2, ChevronDown, ExternalLink } from 'lucide-vue-next'

const store = useAppStore()
const copiedScript = ref(false)
const copiedKey = ref(false)
const dropdownOpen = ref(false)
const selectedKey = ref('nextjs')

const host = 'https://telemetry.ricardtech.top'
const appKey = computed(() => store.selectedApp?.appKey || 'A-SH-0000000000')
const appName = computed(() => store.selectedApp?.name || 'Seu Aplicativo')

const webSnippet = computed(
  () => `<!-- Aptabase Web Analytics (auto-hospedado) -->
<script>
(function () {
  var CHAVE = '${appKey.value}';
  var HOST = '${host}';
  var sessao = sessionStorage.getItem('aptabase_sid') || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
  sessionStorage.setItem('aptabase_sid', sessao);
  var inicio = Date.now();
  var ultimaPagina = '';

  function obterUtm() {
    var q = new URLSearchParams(window.location.search);
    return {
      origem: q.get('utm_source') || '',
      meio: q.get('utm_medium') || '',
      campanha: q.get('utm_campaign') || ''
    };
  }

  function enviar(nome, props, keepAlive) {
    fetch(HOST + '/api/v0/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'App-Key': CHAVE },
      credentials: 'omit',
      keepalive: !!keepAlive,
      body: JSON.stringify({
        timestamp: new Date().toISOString(),
        sessionId: sessao,
        eventName: nome,
        systemProps: { osName: 'Web', sdkVersion: 'aptabase-web@ricardtech' },
        props: props || {}
      })
    }).catch(function () {});
  }

  function registrarPageView() {
    var pagina = window.location.pathname + window.location.search;
    if (pagina === ultimaPagina) return;
    ultimaPagina = pagina;
    var utm = obterUtm();
    enviar('page_view', {
      'Referrer': document.referrer || '',
      'Página': window.location.pathname,
      'Hostname': window.location.hostname,
      'Título': document.title || '',
      'Resolução': window.screen.width + 'x' + window.screen.height,
      'Origem': utm.origem,
      'Meio': utm.meio,
      'Campanha': utm.campanha
    });
  }

  registrarPageView();
  window.addEventListener('popstate', registrarPageView);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      enviar('page_exit', {
        'Página': window.location.pathname,
        'Hostname': window.location.hostname,
        'Tempo na página (s)': Math.max(1, Math.round((Date.now() - inicio) / 1000))
      }, true);
    }
  });
  window.aptabaseTrack = function (nome, props) { enviar(nome, props, false); };
})();
<\/script>`,
)

interface FrameworkItem {
  id: string
  name: string
  icon: string
  repo: string
  title: string
  desc: string
  install: string
  init: string
  track: string
}

const frameworks = computed<FrameworkItem[]>(() => {
  const k = appKey.value
  return [
    {
      id: 'android',
      name: 'Android (Kotlin)',
      icon: '/tools/android.svg',
      repo: 'https://github.com/aptabase/aptabase-kotlin',
      title: 'SDK do Aptabase para Android (Kotlin)',
      desc: 'SDK nativo leve para Android e Android TV com fila em memória e suporte a coroutines.',
      install: 'implementation("com.github.aptabase:aptabase-kotlin:0.0.8")',
      init: `Aptabase.instance.initialize(applicationContext, "${k}", InitOptions(host = "${host}"))`,
      track: `Aptabase.instance.trackEvent("app_started", mapOf("tela" to "Home"))`,
    },
    {
      id: 'swift',
      name: 'Apple (iOS / macOS / Swift)',
      icon: '/tools/apple.svg',
      repo: 'https://github.com/aptabase/aptabase-swift',
      title: 'SDK do Aptabase para Swift (iOS / macOS)',
      desc: 'Pacote Swift Package Manager nativo para iOS, iPadOS e macOS.',
      install: 'https://github.com/aptabase/aptabase-swift',
      init: `Aptabase.shared.initialize(appKey: "${k}", with: InitOptions(host: "${host}"))`,
      track: `Aptabase.shared.trackEvent("app_started", with: ["screen": "Main"])`,
    },
    {
      id: 'electron',
      name: 'Electron',
      icon: '/tools/electron.svg',
      repo: 'https://github.com/aptabase/aptabase-electron',
      title: 'SDK do Aptabase para Electron',
      desc: 'Telemetria para apps desktop Electron no processo principal e renderer.',
      install: 'bun add @aptabase/electron',
      init: `import { initialize } from "@aptabase/electron/main";\ninitialize("${k}", { host: "${host}" });`,
      track: `import { trackEvent } from "@aptabase/electron/main";\ntrackEvent("app_started");`,
    },
    {
      id: 'flutter',
      name: 'Flutter',
      icon: '/tools/flutter.svg',
      repo: 'https://github.com/aptabase/aptabase_flutter',
      title: 'SDK do Aptabase para Flutter',
      desc: 'Plugin multiplataforma para Android, iOS, macOS, Windows e Linux.',
      install: 'flutter pub add aptabase_flutter',
      init: `await Aptabase.init("${k}", InitOptions(host: "${host}"));`,
      track: `Aptabase.instance.trackEvent("app_started", {"plataforma": "flutter"});`,
    },
    {
      id: 'nativescript',
      name: 'NativeScript',
      icon: '/tools/nativescript.svg',
      repo: 'https://github.com/nstudio/nativescript-plugins',
      title: 'SDK do Aptabase para NativeScript',
      desc: 'Plugin oficial para aplicativos NativeScript.',
      install: 'ns plugin add @nstudio/nativescript-aptabase',
      init: `Aptabase.init("${k}", { host: "${host}" });`,
      track: `Aptabase.trackEvent("app_started");`,
    },
    {
      id: 'nextjs',
      name: 'Next.js',
      icon: '/tools/nextjs.svg',
      repo: 'https://github.com/aptabase/aptabase-js/tree/main/packages/react',
      title: 'SDK do Aptabase para React e Next.js',
      desc: 'Um SDK ultraleve (menos de 1 kB) para integrar sua aplicação React / Next.js ao Aptabase com telemetria rápida, segura e focada em privacidade.',
      install: 'bun add @aptabase/react',
      init: `import { AptabaseProvider } from "@aptabase/react";\n\nexport default function RootLayout({ children }: { children: React.ReactNode }) {\n  return (\n    <AptabaseProvider appKey="${k}" options={{ host: "${host}" }}>\n      {children}\n    </AptabaseProvider>\n  );\n}`,
      track: `import { useAptabase } from "@aptabase/react";\n\nexport function MeuBotao() {\n  const { trackEvent } = useAptabase();\n  return <button onClick={() => trackEvent("botao_clicado")}>Clique Aqui</button>;\n}`,
    },
    {
      id: 'maui',
      name: '.NET MAUI',
      icon: '/tools/dotnet.svg',
      repo: 'https://github.com/aptabase/aptabase-maui',
      title: 'SDK do Aptabase para .NET MAUI',
      desc: 'Pacote NuGet para aplicações .NET MAUI.',
      install: 'dotnet add package Aptabase.Maui',
      init: `builder.Services.AddAptabase("${k}", options => { options.Host = "${host}"; });`,
      track: `_aptabase.TrackEvent("app_started");`,
    },
    {
      id: 'python',
      name: 'Python',
      icon: '/tools/python.svg',
      repo: 'https://github.com/aptabase/aptabase-python',
      title: 'SDK do Aptabase para Python',
      desc: 'Cliente Python para scripts, CLIs e backends.',
      install: 'pip install aptabase',
      init: `from aptabase import Aptabase\nclient = Aptabase("${k}", host="${host}")`,
      track: `client.track("app_started", {"env": "production"})`,
    },
    {
      id: 'unity',
      name: 'Unity Engine',
      icon: '/tools/unity.svg',
      repo: 'https://github.com/aptabase/aptabase-unity',
      title: 'SDK do Aptabase para Unity',
      desc: 'Pacote UPM para jogos e apps em Unity.',
      install: 'https://github.com/aptabase/aptabase-unity.git',
      init: `Aptabase.Init("${k}", new InitOptions { Host = "${host}" });`,
      track: `Aptabase.TrackEvent("level_started");`,
    },
    {
      id: 'react',
      name: 'React',
      icon: '/tools/react.svg',
      repo: 'https://github.com/aptabase/aptabase-js/tree/main/packages/react',
      title: 'SDK do Aptabase para React',
      desc: 'Provider e hook `useAptabase()` para SPAs React.',
      install: 'bun add @aptabase/react',
      init: `<AptabaseProvider appKey="${k}" options={{ host: "${host}" }}>{children}</AptabaseProvider>`,
      track: `const { trackEvent } = useAptabase();\ntrackEvent("evento_teste");`,
    },
    {
      id: 'react-native',
      name: 'React Native',
      icon: '/tools/react-native.svg',
      repo: 'https://github.com/aptabase/aptabase-react-native',
      title: 'SDK do Aptabase para React Native',
      desc: 'SDK nativo para apps React Native & Expo.',
      install: 'bun add @aptabase/react-native',
      init: `import Aptabase from "@aptabase/react-native";\nAptabase.init("${k}", { host: "${host}" });`,
      track: `Aptabase.trackEvent("app_started");`,
    },
    {
      id: 'remix',
      name: 'Remix',
      icon: '/tools/remix.svg',
      repo: 'https://github.com/aptabase/aptabase-js/tree/main/packages/react',
      title: 'SDK do Aptabase para Remix',
      desc: 'Integração React para aplicações Remix.',
      install: 'bun add @aptabase/react',
      init: `<AptabaseProvider appKey="${k}" options={{ host: "${host}" }}><Outlet /></AptabaseProvider>`,
      track: `trackEvent("page_action");`,
    },
    {
      id: 'tauri',
      name: 'Tauri',
      icon: '/tools/tauri.svg',
      repo: 'https://github.com/aptabase/tauri-plugin-aptabase',
      title: 'Plugin Oficial do Aptabase para Tauri (Rust)',
      desc: 'Plugin nativo em Rust para aplicativos desktop Tauri 2.',
      install: 'cargo add tauri-plugin-aptabase',
      init: `tauri::Builder::default().plugin(tauri_plugin_aptabase::Builder::new("${k}").with_options(InitOptions { host: Some("${host}".into()) }).build())`,
      track: `app.track_event("app_started", None);`,
    },
    {
      id: 'unreal',
      name: 'Unreal Engine',
      icon: '/tools/unreal.svg',
      repo: 'https://github.com/aptabase/aptabase-unreal',
      title: 'Plugin do Aptabase para Unreal Engine',
      desc: 'Integração C++/Blueprints para Unreal Engine.',
      install: 'Adicionar módulo Aptabase ao projeto Unreal',
      init: `UAptabase::Initialize("${k}", "${host}");`,
      track: `UAptabase::TrackEvent("game_started");`,
    },
    {
      id: 'vue',
      name: 'Vue',
      icon: '/tools/vue.svg',
      repo: 'https://github.com/aptabase/aptabase-js/tree/main/packages/vue',
      title: 'SDK do Aptabase para Vue 3',
      desc: 'Plugin e composable oficial para Vue 3.',
      install: 'bun add @aptabase/vue',
      init: `app.use(createAptabase({ appKey: "${k}", options: { host: "${host}" } }))`,
      track: `const { trackEvent } = useAptabase();\ntrackEvent("botao_clicado");`,
    },
    {
      id: 'nuxtjs',
      name: 'Nuxt.js',
      icon: '/tools/nuxt.svg',
      repo: 'https://github.com/aptabase/aptabase-js/tree/main/packages/nuxt',
      title: 'Módulo do Aptabase para Nuxt',
      desc: 'Módulo oficial Nuxt 3/4 com configuração automática.',
      install: 'bun add @aptabase/nuxt',
      init: `export default defineNuxtConfig({ modules: ["@aptabase/nuxt"], aptabase: { appKey: "${k}", options: { host: "${host}" } } });`,
      track: `useTrackEvent("acao");`,
    },
    {
      id: 'webapp',
      name: 'Web App (JS / TS)',
      icon: '/tools/javascript.svg',
      repo: 'https://github.com/aptabase/aptabase-js/tree/main/packages/web',
      title: 'SDK do Aptabase para Web (JS / TS)',
      desc: 'SDK universal JavaScript/TypeScript sem dependências.',
      install: 'bun add @aptabase/web',
      init: `import { init } from "@aptabase/web";\ninit("${k}", { host: "${host}" });`,
      track: `import { trackEvent } from "@aptabase/web";\ntrackEvent("evento");`,
    },
    {
      id: 'browser',
      name: 'Extensão de Navegador (Chrome / Edge / Firefox)',
      icon: '/tools/chrome.svg',
      repo: 'https://github.com/aptabase/aptabase-js/tree/main/packages/browser',
      title: 'SDK para Extensões de Navegador',
      desc: 'Compatível com Manifest V3 (Service Workers).',
      install: 'bun add @aptabase/browser',
      init: `import { init } from "@aptabase/browser";\ninit("${k}", { host: "${host}" });`,
      track: `trackEvent("extension_opened");`,
    },
  ]
})

const currentFw = computed(() => frameworks.value.find((f) => f.id === selectedKey.value) ?? frameworks.value[0])

async function copyText(text: string, which: 'script' | 'key') {
  await navigator.clipboard.writeText(text)
  if (which === 'script') {
    copiedScript.value = true
    setTimeout(() => (copiedScript.value = false), 2000)
  } else {
    copiedKey.value = true
    setTimeout(() => (copiedKey.value = false), 2000)
  }
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold tracking-tight">Instruções de Instalação</h1>
      <p class="text-sm text-muted-foreground">Integre seu site ou aplicativo com a telemetria</p>
    </div>

    <!-- Card 1: Análise Web (script auto-hospedado) -->
    <div class="rounded-xl border border-border bg-card p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-lg bg-blue-500/15 text-blue-400 flex items-center justify-center">
            <Code2 class="w-5 h-5" />
          </div>
          <div>
            <h2 class="text-sm font-semibold">Análise Web</h2>
            <p class="text-xs text-muted-foreground">
              Adicione este script no &lt;head&gt; de qualquer site para instrumentar <strong>{{ appName }}</strong>.
            </p>
          </div>
        </div>
        <button
          @click="copyText(webSnippet, 'script')"
          class="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-secondary"
        >
          <Check v-if="copiedScript" class="w-3.5 h-3.5 text-emerald-400" />
          <Copy v-else class="w-3.5 h-3.5" />
          {{ copiedScript ? 'Copiado' : 'Copiar' }}
        </button>
      </div>
      <pre class="rounded-lg bg-background border border-border p-4 text-xs font-mono overflow-x-auto max-h-80">{{ webSnippet }}</pre>
    </div>

    <!-- Card 2: Chave do Aplicativo -->
    <div class="inline-block rounded-xl border border-border bg-card p-4 space-y-1">
      <div class="text-xs text-muted-foreground">
        Chave de aplicativo para <strong>{{ appName }}</strong>
      </div>
      <div class="flex items-center gap-2">
        <code class="text-lg font-mono font-bold tracking-wide">{{ appKey }}</code>
        <button @click="copyText(appKey, 'key')" class="p-1.5 rounded-md hover:bg-secondary">
          <Check v-if="copiedKey" class="w-4 h-4 text-emerald-400" />
          <Copy v-else class="w-4 h-4 text-muted-foreground" />
        </button>
      </div>
      <div class="text-xs text-muted-foreground">É utilizada pelo SDK para identificar o seu aplicativo.</div>
    </div>

    <!-- Dropdown bonito de 18 Frameworks -->
    <div class="flex flex-wrap items-center justify-between gap-4 relative">
      <div class="relative w-80">
        <div v-if="dropdownOpen" class="fixed inset-0 z-40" @click="dropdownOpen = false" />
        <button
          @click="dropdownOpen = !dropdownOpen"
          class="w-full flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm font-medium hover:bg-secondary transition"
        >
          <span class="flex items-center gap-2.5 truncate">
            <img :src="currentFw.icon" class="w-4 h-4 shrink-0" alt="" />
            <span class="truncate">{{ currentFw.name }}</span>
          </span>
          <ChevronDown class="w-4 h-4 text-muted-foreground shrink-0" />
        </button>

        <div
          v-if="dropdownOpen"
          class="absolute left-0 right-0 top-12 z-50 rounded-xl border border-border p-1.5 shadow-2xl max-h-80 overflow-y-auto space-y-0.5"
          style="background-color: hsl(var(--popover))"
        >
          <button
            v-for="fw in frameworks"
            :key="fw.id"
            @click="selectedKey = fw.id; dropdownOpen = false"
            class="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm hover:bg-secondary transition text-left"
            :class="selectedKey === fw.id ? 'bg-accent text-accent-foreground font-medium' : ''"
          >
            <img :src="fw.icon" class="w-4 h-4 shrink-0" alt="" />
            <span class="truncate">{{ fw.name }}</span>
          </button>
        </div>
      </div>

      <a
        :href="currentFw.repo"
        target="_blank"
        rel="noopener"
        class="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <ExternalLink class="w-3.5 h-3.5" /> Ver no GitHub
      </a>
    </div>

    <!-- Guia Passo a Passo do Framework Selecionado -->
    <div class="space-y-5">
      <div>
        <h2 class="text-xl font-bold">{{ currentFw.title }}</h2>
        <p class="text-sm text-muted-foreground mt-1">{{ currentFw.desc }}</p>
      </div>

      <div class="space-y-2">
        <h3 class="text-base font-semibold">1. Instalação</h3>
        <pre class="rounded-lg bg-card border border-border p-4 text-xs font-mono overflow-x-auto">{{ currentFw.install }}</pre>
      </div>

      <div class="space-y-2">
        <h3 class="text-base font-semibold">2. Inicialização</h3>
        <pre class="rounded-lg bg-card border border-border p-4 text-xs font-mono overflow-x-auto">{{ currentFw.init }}</pre>
      </div>

      <div class="space-y-2">
        <h3 class="text-base font-semibold">3. Rastreando Eventos</h3>
        <pre class="rounded-lg bg-card border border-border p-4 text-xs font-mono overflow-x-auto">{{ currentFw.track }}</pre>
      </div>
    </div>
  </div>
</template>

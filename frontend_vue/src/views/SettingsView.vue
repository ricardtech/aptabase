<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import { apiFetch } from '../lib/api'

type TabKey =
  | 'geral'
  | 'alertas'
  | 'alertas-globais'
  | 'monitores'
  | 'compartilhamento'
  | 'transferencia'
  | 'perigo'

const tabs: { key: TabKey; label: string }[] = [
  { key: 'geral', label: 'Geral' },
  { key: 'alertas', label: 'Alertas e Notificações' },
  { key: 'alertas-globais', label: 'Alertas Globais' },
  { key: 'monitores', label: 'Monitores' },
  { key: 'compartilhamento', label: 'Compartilhamento' },
  { key: 'transferencia', label: 'Transferência de Propriedade' },
  { key: 'perigo', label: 'Zona de Perigo' },
]

const store = useAppStore()
const router = useRouter()
const activeTab = ref<TabKey>('geral')
const feedback = ref('')

// Geral
const name = ref(store.selectedApp?.name || '')
const iconPreview = ref<string>('')
const iconBase64 = ref<string>('')

// Compartilhamento & Transferência
const shares = ref<{ email: string; createdAt: string }[]>([])
const shareEmail = ref('')
const transferEmail = ref('')

// Alertas do App & Globais
const appAlert = ref({
  useGlobal: true,
  telegramEnabled: false,
  telegramBotToken: '',
  telegramChatId: '',
  whatsgoEnabled: false,
  whatsgoUrl: '',
  whatsgoInstance: '',
  whatsgoToken: '',
  whatsgoPhone: '',
})
const globalAlert = ref({
  telegramEnabled: false,
  telegramBotToken: '',
  telegramChatId: '',
  whatsgoEnabled: false,
  whatsgoUrl: '',
  whatsgoInstance: '',
  whatsgoToken: '',
  whatsgoPhone: '',
})

watch(
  () => store.selectedApp,
  (app) => {
    name.value = app?.name || ''
    loadTabAux()
  },
)

async function loadTabAux() {
  const id = store.selectedApp?.id
  if (!id) return
  const [sh, al, gl] = await Promise.all([
    apiFetch<{ email: string; createdAt: string }[]>(`/api/_apps/${id}/shares`).catch(() => []),
    apiFetch<typeof appAlert.value>(`/api/apps/${id}/alerts`).catch(() => null),
    apiFetch<typeof globalAlert.value>('/api/alerts/global').catch(() => null),
  ])
  shares.value = sh
  if (al) Object.assign(appAlert.value, al)
  if (gl) Object.assign(globalAlert.value, gl)
}

function onPickIcon(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    const res = String(reader.result || '')
    iconPreview.value = res
    iconBase64.value = res
  }
  reader.readAsDataURL(file)
}

async function saveGeneral() {
  const id = store.selectedApp?.id
  if (!id || name.value.trim().length < 2) return
  await apiFetch(`/api/_apps/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name: name.value.trim(), icon: iconBase64.value }),
  })
  iconBase64.value = ''
  await store.loadApps()
  feedback.value = 'Configurações gerais salvas com sucesso!'
}

async function saveAppAlerts() {
  const id = store.selectedApp?.id
  if (!id) return
  await apiFetch(`/api/apps/${id}/alerts`, { method: 'PUT', body: JSON.stringify(appAlert.value) })
  feedback.value = 'Alertas do aplicativo salvos!'
}

async function saveGlobalAlerts() {
  await apiFetch('/api/alerts/global', { method: 'PUT', body: JSON.stringify(globalAlert.value) })
  feedback.value = 'Alertas globais salvos!'
}

async function addShare() {
  const id = store.selectedApp?.id
  if (!id || !shareEmail.value.trim()) return
  await apiFetch(`/api/_apps/${id}/shares/${encodeURIComponent(shareEmail.value.trim())}`, { method: 'PUT' })
  shareEmail.value = ''
  await loadTabAux()
  feedback.value = 'Convite de compartilhamento adicionado!'
}

async function removeShare(email: string) {
  const id = store.selectedApp?.id
  if (!id) return
  await apiFetch(`/api/_apps/${id}/shares/${encodeURIComponent(email)}`, { method: 'DELETE' })
  await loadTabAux()
}

async function sendTransfer() {
  const id = store.selectedApp?.id
  if (!id || !transferEmail.value.trim()) return
  await apiFetch(`/api/_apps/${id}/requests`, {
    method: 'POST',
    body: JSON.stringify({ targetUserEmail: transferEmail.value.trim(), purpose: 'AppOwnership' }),
  })
  transferEmail.value = ''
  feedback.value = 'Solicitação de transferência enviada!'
}

async function deleteApp() {
  const id = store.selectedApp?.id
  if (!id) return
  if (!confirm(`Excluir permanentemente "${store.selectedApp?.name}"?`)) return
  await apiFetch(`/api/_apps/${id}`, { method: 'DELETE' })
  await store.loadApps()
  router.push('/')
}

onMounted(loadTabAux)
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold tracking-tight">Configurações</h1>
      <p class="text-sm text-muted-foreground">Gerencie as configurações do seu aplicativo</p>
    </div>

    <!-- 7 Abas Idênticas ao Print 10 -->
    <div class="flex flex-wrap gap-6 border-b border-border text-sm">
      <button
        v-for="t in tabs"
        :key="t.key"
        @click="activeTab = t.key; feedback = ''"
        class="pb-3 -mb-px transition border-b-2"
        :class="activeTab === t.key ? 'border-foreground text-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground'"
      >
        {{ t.label }}
      </button>
    </div>

    <div v-if="feedback" class="rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 px-3 py-2 text-sm">
      {{ feedback }}
    </div>

    <!-- Aba Geral -->
    <div v-if="activeTab === 'geral'" class="space-y-6 max-w-2xl">
      <div class="space-y-2">
        <div class="text-sm font-medium">Ícone</div>
        <div class="flex items-center gap-4">
          <img
            v-if="iconPreview || store.selectedApp?.iconPath"
            :src="iconPreview || `/uploads/${store.selectedApp?.iconPath}`"
            class="w-12 h-12 rounded-xl object-cover border border-border"
            alt=""
          />
          <div v-else class="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center font-bold">
            {{ store.selectedApp?.name?.slice(0, 1) || 'A' }}
          </div>
          <label class="cursor-pointer text-sm font-medium hover:underline">
            Alterar
            <input type="file" accept="image/*" class="hidden" @change="onPickIcon" />
          </label>
        </div>
        <p class="text-sm text-muted-foreground">Formatos suportados: PNG, JPG, WebP e SVG.</p>
      </div>

      <div class="rounded-xl border border-border bg-card p-5 space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-medium">App Key (ID do Aplicativo)</label>
          <div class="flex items-center gap-2">
            <input :value="store.selectedApp?.id || ''" readonly class="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm font-mono" />
          </div>
          <p class="text-xs text-muted-foreground">Chave usada pelos SDKs para enviar eventos para este aplicativo.</p>
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-medium">Nome do Aplicativo</label>
          <input v-model="name" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
          <p class="text-xs text-muted-foreground">Um nome amigável para identificar seu app.</p>
        </div>

        <button @click="saveGeneral" class="rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2">
          Salvar Alterações
        </button>
      </div>
    </div>

    <!-- Aba Alertas e Notificações -->
    <div v-else-if="activeTab === 'alertas'" class="space-y-4 max-w-2xl rounded-xl border border-border bg-card p-5 text-sm">
      <label class="flex items-center gap-2 font-medium">
        <input type="checkbox" v-model="appAlert.useGlobal" /> Usar configurações globais de alerta
      </label>
      <div v-if="!appAlert.useGlobal" class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="space-y-2">
          <label class="flex items-center gap-2"><input type="checkbox" v-model="appAlert.telegramEnabled" /> Telegram</label>
          <input v-model="appAlert.telegramBotToken" placeholder="Bot Token" class="w-full rounded-lg border border-input bg-background px-3 py-2" />
          <input v-model="appAlert.telegramChatId" placeholder="Chat ID" class="w-full rounded-lg border border-input bg-background px-3 py-2" />
        </div>
        <div class="space-y-2">
          <label class="flex items-center gap-2"><input type="checkbox" v-model="appAlert.whatsgoEnabled" /> WhatsGo</label>
          <input v-model="appAlert.whatsgoUrl" placeholder="URL WhatsGo" class="w-full rounded-lg border border-input bg-background px-3 py-2" />
          <input v-model="appAlert.whatsgoInstance" placeholder="Instância" class="w-full rounded-lg border border-input bg-background px-3 py-2" />
          <input v-model="appAlert.whatsgoPhone" placeholder="Telefone" class="w-full rounded-lg border border-input bg-background px-3 py-2" />
        </div>
      </div>
      <button @click="saveAppAlerts" class="rounded-lg bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 font-medium">Salvar Alertas</button>
    </div>

    <!-- Aba Alertas Globais -->
    <div v-else-if="activeTab === 'alertas-globais'" class="space-y-4 max-w-2xl rounded-xl border border-border bg-card p-5 text-sm">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="space-y-2">
          <label class="flex items-center gap-2 font-medium"><input type="checkbox" v-model="globalAlert.telegramEnabled" /> Telegram Global</label>
          <input v-model="globalAlert.telegramBotToken" placeholder="Bot Token" class="w-full rounded-lg border border-input bg-background px-3 py-2" />
          <input v-model="globalAlert.telegramChatId" placeholder="Chat ID" class="w-full rounded-lg border border-input bg-background px-3 py-2" />
        </div>
        <div class="space-y-2">
          <label class="flex items-center gap-2 font-medium"><input type="checkbox" v-model="globalAlert.whatsgoEnabled" /> WhatsGo Global</label>
          <input v-model="globalAlert.whatsgoUrl" placeholder="URL WhatsGo" class="w-full rounded-lg border border-input bg-background px-3 py-2" />
          <input v-model="globalAlert.whatsgoInstance" placeholder="Instância" class="w-full rounded-lg border border-input bg-background px-3 py-2" />
          <input v-model="globalAlert.whatsgoPhone" placeholder="Telefone" class="w-full rounded-lg border border-input bg-background px-3 py-2" />
        </div>
      </div>
      <button @click="saveGlobalAlerts" class="rounded-lg bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 font-medium">Salvar Alertas Globais</button>
    </div>

    <!-- Aba Monitores -->
    <div v-else-if="activeTab === 'monitores'" class="rounded-xl border border-border bg-card p-5 text-sm space-y-3">
      <p class="text-muted-foreground">Gerencie todos os monitores HTTP e alertas na tela dedicada de Monitores.</p>
      <button @click="router.push(`/${store.selectedApp?.id}/monitors`)" class="rounded-lg bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 font-medium">
        Abrir Monitores
      </button>
    </div>

    <!-- Aba Compartilhamento -->
    <div v-else-if="activeTab === 'compartilhamento'" class="space-y-4 max-w-2xl rounded-xl border border-border bg-card p-5 text-sm">
      <div class="flex gap-2">
        <input v-model="shareEmail" type="email" placeholder="equipe@empresa.com" class="flex-1 rounded-lg border border-input bg-background px-3 py-2" />
        <button @click="addShare" class="rounded-lg bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 font-medium">Convidar</button>
      </div>
      <div v-for="s in shares" :key="s.email" class="flex items-center justify-between py-2 border-b border-border">
        <span>{{ s.email }}</span>
        <button @click="removeShare(s.email)" class="text-xs text-destructive hover:underline">Remover</button>
      </div>
    </div>

    <!-- Aba Transferência de Propriedade -->
    <div v-else-if="activeTab === 'transferencia'" class="space-y-4 max-w-2xl rounded-xl border border-border bg-card p-5 text-sm">
      <p class="text-muted-foreground">Transfira a propriedade deste aplicativo para outra conta cadastrada.</p>
      <div class="flex gap-2">
        <input v-model="transferEmail" type="email" placeholder="novo-dono@empresa.com" class="flex-1 rounded-lg border border-input bg-background px-3 py-2" />
        <button @click="sendTransfer" class="rounded-lg bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 font-medium">Solicitar Transferência</button>
      </div>
    </div>

    <!-- Aba Zona de Perigo -->
    <div v-else class="max-w-2xl rounded-xl border border-destructive/40 bg-destructive/5 p-5 space-y-3">
      <div class="text-sm font-semibold text-destructive">Zona de Perigo</div>
      <p class="text-sm text-muted-foreground">A exclusão é irreversível e remove o aplicativo da listagem.</p>
      <button @click="deleteApp" class="rounded-lg bg-destructive text-white text-sm font-medium px-4 py-2">
        Excluir {{ store.selectedApp?.name }}
      </button>
    </div>
  </div>
</template>

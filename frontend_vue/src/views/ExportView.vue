<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue'
import { useAppStore } from '../stores/app'
import { apiFetch } from '../lib/api'
import { Download, RefreshCw, Check, Plug, FileSpreadsheet, BarChart2, BookOpen, Code2 } from 'lucide-vue-next'

const store = useAppStore()
const downloadUrl = computed(() =>
  store.selectedApp?.id ? `/api/_export/download?appId=${encodeURIComponent(store.selectedApp.id)}` : '#',
)

const s3 = ref({
  s3Endpoint: '',
  s3Bucket: '',
  s3Region: 'us-east-1',
  s3AccessKey: '',
  s3SecretKey: '',
  enabled: true,
  lastExportedAt: null as string | null,
})
const feedback = ref('')

async function loadS3() {
  const id = store.selectedApp?.id
  if (!id) return
  const data = await apiFetch<typeof s3.value>(`/api/apps/${id}/export/s3`).catch(() => null)
  if (data) Object.assign(s3.value, data)
}

async function saveS3() {
  const id = store.selectedApp?.id
  if (!id) return
  await apiFetch(`/api/apps/${id}/export/s3`, { method: 'PUT', body: JSON.stringify(s3.value) })
  feedback.value = 'Configuração RustFS/S3 salva!'
}

async function testS3() {
  const id = store.selectedApp?.id
  if (!id) return
  await apiFetch(`/api/apps/${id}/export/s3/test`, { method: 'POST' })
  feedback.value = 'Conexão RustFS/S3 validada!'
}

async function syncS3() {
  const id = store.selectedApp?.id
  if (!id) return
  await apiFetch(`/api/apps/${id}/export/s3/sync`, { method: 'POST' })
  feedback.value = 'Sincronização de eventos disparada!'
}

watch(() => store.selectedApp?.id, loadS3)
onMounted(loadS3)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Exportar Dados</h1>
        <p class="text-sm text-muted-foreground">Exporte seus eventos em CSV ou sincronize automaticamente com RustFS / S3</p>
      </div>
      <a
        :href="downloadUrl"
        class="inline-flex items-center gap-2 rounded-lg bg-primary text-white text-sm font-medium px-4 py-2 hover:opacity-90"
      >
        <Download class="w-4 h-4" /> Baixar CSV
      </a>
    </div>

    <!-- Configuração RustFS / S3 (Print 6) -->
    <div class="rounded-xl border border-border bg-card p-5 space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold">Sincronização RustFS / S3</h2>
        <span v-if="s3.lastExportedAt" class="text-xs text-muted-foreground">
          Última sincronização com RustFS: {{ new Date(s3.lastExportedAt).toLocaleString('pt-BR') }}
        </span>
      </div>

      <div v-if="feedback" class="rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 px-3 py-2 text-xs">
        {{ feedback }}
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
        <input v-model="s3.s3Endpoint" placeholder="Endpoint RustFS / S3 (ex: https://s3.ricardtech.top)" class="rounded-lg border border-input bg-background px-3 py-2" />
        <input v-model="s3.s3Bucket" placeholder="Bucket" class="rounded-lg border border-input bg-background px-3 py-2" />
        <input v-model="s3.s3Region" placeholder="Região (ex: us-east-1)" class="rounded-lg border border-input bg-background px-3 py-2" />
        <input v-model="s3.s3AccessKey" placeholder="Access Key" class="rounded-lg border border-input bg-background px-3 py-2" />
        <input v-model="s3.s3SecretKey" type="password" placeholder="Secret Key" class="md:col-span-2 rounded-lg border border-input bg-background px-3 py-2" />
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap gap-2">
          <button @click="testS3" class="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs hover:bg-secondary">
            <Plug class="w-3.5 h-3.5" /> Testar Conexão RustFS
          </button>
          <button @click="syncS3" class="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs hover:bg-secondary">
            <RefreshCw class="w-3.5 h-3.5" /> Sincronizar Eventos
          </button>
        </div>
        <button @click="saveS3" class="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 text-xs font-medium">
          <Check class="w-3.5 h-3.5" /> Salvar Configuração RustFS
        </button>
      </div>
    </div>

    <!-- Ferramentas de Análise (Print 6) -->
    <div class="space-y-3">
      <p class="text-sm text-muted-foreground">Aqui está uma lista de ferramentas que você pode usar para consultar seus dados:</p>
      <div class="space-y-2.5">
        <div class="rounded-xl border border-border bg-card p-4 flex items-start gap-3">
          <FileSpreadsheet class="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <div class="text-sm font-semibold">Microsoft Excel</div>
            <p class="text-sm text-muted-foreground">A planilha mais popular do mundo funciona muito bem com arquivos CSV do Aptabase. Abra no Excel e explore seus dados com tabelas dinâmicas e gráficos.</p>
          </div>
        </div>
        <div class="rounded-xl border border-border bg-card p-4 flex items-start gap-3">
          <BarChart2 class="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <div class="text-sm font-semibold">Microsoft Power BI</div>
            <p class="text-sm text-muted-foreground">O Power BI é uma ferramenta poderosa para visualização e análise avançada de dados de telemetria.</p>
          </div>
        </div>
        <div class="rounded-xl border border-border bg-card p-4 flex items-start gap-3">
          <BookOpen class="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
          <div>
            <div class="text-sm font-semibold">JupyterLab e Jupyter Notebook</div>
            <p class="text-sm text-muted-foreground">O Jupyter é uma ferramenta flexível para análise e ciência de dados com suporte a Python, R e visualizações customizadas.</p>
          </div>
        </div>
        <div class="rounded-xl border border-border bg-card p-4 flex items-start gap-3">
          <Code2 class="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
          <div>
            <div class="text-sm font-semibold">Crie sua própria pipeline</div>
            <p class="text-sm text-muted-foreground">O formato CSV é amplamente suportado nativamente pela maioria das linguagens de programação e bancos de dados.</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

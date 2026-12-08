<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { apiFetch } from '../lib/api'
import { useAppStore } from '../stores/app'
import BrandLogo from '../components/BrandLogo.vue'
import { Eye, EyeOff } from 'lucide-vue-next'

const router = useRouter()
const store = useAppStore()

const isRegister = ref(false)
const name = ref('')
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    const endpoint = isRegister.value ? '/api/_auth/register' : '/api/_auth/login'
    const payload = isRegister.value
      ? { name: name.value, email: email.value, password: password.value }
      : { email: email.value, password: password.value }
    await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(payload) })
    await store.loadSession()
    router.push('/')
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Falha na autenticação.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center p-4 bg-background">
    <div class="w-full max-w-md rounded-xl border border-border bg-card p-6 md:p-8 shadow-lg space-y-6">
      <div class="flex flex-col items-center text-center space-y-3">
        <BrandLogo centered />
        <h1 class="text-lg font-semibold">{{ isRegister ? 'Criar conta' : 'Entrar no console' }}</h1>
      </div>

      <div v-if="error" class="rounded-lg border border-destructive/40 bg-destructive/10 text-destructive px-3 py-2 text-sm">
        {{ error }}
      </div>

      <form @submit.prevent="submit" class="space-y-4">
        <div v-if="isRegister" class="space-y-1.5">
          <label class="text-sm font-medium">Nome</label>
          <input
            v-model="name"
            type="text"
            required
            placeholder="Seu nome"
            class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-medium">E-mail</label>
          <input
            v-model="email"
            type="email"
            required
            placeholder="voce@empresa.com"
            class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-medium">Senha</label>
          <div class="relative">
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              required
              placeholder="••••••••"
              class="w-full rounded-lg border border-input bg-background pl-3 pr-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <button
              type="button"
              @click="showPassword = !showPassword"
              class="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition"
              :title="showPassword ? 'Ocultar senha' : 'Ver senha'"
            >
              <EyeOff v-if="showPassword" class="w-4 h-4" />
              <Eye v-else class="w-4 h-4" />
            </button>
          </div>
        </div>

        <button
          type="submit"
          :disabled="loading"
          class="w-full rounded-lg bg-primary text-white font-medium py-2.5 text-sm hover:opacity-90 disabled:opacity-50 transition"
        >
          {{ loading ? 'Processando...' : isRegister ? 'Criar conta' : 'Entrar' }}
        </button>
      </form>

      <div class="text-center text-xs text-muted-foreground">
        <button @click="isRegister = !isRegister" class="text-primary hover:underline">
          {{ isRegister ? 'Já tem conta? Fazer login' : 'Não tem conta? Cadastre-se' }}
        </button>
      </div>
    </div>
  </div>
</template>

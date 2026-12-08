import type { AppItem } from '../stores/app'

export type AppCategory = 'android' | 'web' | 'server' | 'other'

export const CATEGORY_META: Record<AppCategory, { label: string }> = {
  android: { label: 'APLICATIVOS ANDROID' },
  web: { label: 'WEB' },
  server: { label: 'SERVIDOR' },
  other: { label: 'OUTROS' },
}

const EXPLICIT_MAP: Record<string, AppCategory> = {
  'Play Max': 'android',
  'Max Vision': 'android',
  'IBO One': 'android',
  'IBO Player Pro': 'android',
  YouTivi: 'android',
  'CDN Proxy': 'web',
  'DeskMax CRM': 'web',
  'Loja de Aplicativos': 'web',
  'Omni Gestor': 'web',
  'Pay Hub': 'web',
  'Vikunja - Ricard Tasks': 'web',
}

function inferCategory(name: string): AppCategory {
  const n = name.toLowerCase()
  if (/tv|android|player|youtivi|max vision|play max|ibo/.test(n)) return 'android'
  if (/server|backend|api|worker|daemon|cli/.test(n)) return 'server'
  if (/web|site|proxy|painel|gestor|loja|crm|hub|vikunja|dashboard/.test(n)) return 'web'
  return 'other'
}

export function getAppCategory(app: AppItem): AppCategory {
  const explicit = app.category?.trim().toLowerCase()
  if (explicit === 'android' || explicit === 'web' || explicit === 'server' || explicit === 'other') {
    return explicit
  }
  return EXPLICIT_MAP[app.name.trim()] ?? inferCategory(app.name.trim())
}

export function groupAppsByCategory(apps: AppItem[]): { category: AppCategory; apps: AppItem[] }[] {
  const order: AppCategory[] = ['android', 'web', 'server', 'other']
  const groups = new Map<AppCategory, AppItem[]>(order.map((c) => [c, []]))
  for (const app of apps) {
    groups.get(getAppCategory(app))!.push(app)
  }
  return order
    .map((category) => ({ category, apps: groups.get(category)! }))
    .filter((g) => g.apps.length > 0)
}

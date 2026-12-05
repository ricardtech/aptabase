import type { Application } from "./apps";

/**
 * Classificação de Properties no estilo Appwrite.
 *
 * Variáveis de interface: esta classificação é feita somente na interface
 * (derivada do nome do aplicativo). Nenhum campo é adicionado ao servidor,
 * nenhum dado de ingestão é alterado.
 * Assim, todos os SDKs já rodando (PlayMax, Max Vision, sites, Pay_Hub)
 * continuam funcionando exatamente como antes.
 */

export type AppCategory = "android" | "web" | "server" | "other";

export const CATEGORY_META: Record<AppCategory, { label: string; description: string }> = {
  android: {
    label: "Aplicativos Android",
    description: "Apps nativos e Android TV (diferenciados por Tipo de Aparelho)",
  },
  web: {
    label: "Web",
    description: "Sites e painéis web instrumentados",
  },
  server: {
    label: "Servidor",
    description: "Serviços que enviam eventos via API (deviceModel = API Client)",
  },
  other: {
    label: "Outros",
    description: "Aplicativos ainda não classificados",
  },
};

/**
 * Mapeamento explícito dos apps conhecidos (nomes exatos do banco de produção).
 * Android engloba celular, tablet e Android TV —同样是 Android, não separamos.
 */
const EXPLICIT_MAP: Record<string, AppCategory> = {
  "Play Max": "android",
  "Max Vision": "android",
  "IBO One": "android",
  "IBO Player Pro": "android",
  "YouTivi": "android",
  "CDN Proxy": "web",
  "DeskMax CRM": "web",
  "Loja de Aplicativos": "web",
  "Omni Gestor": "web",
  "Pay Hub": "web",
  "Vikunja - Ricard Tasks": "web",
};

/** Heurística para apps novos ainda não mapeados explicitamente. */
function inferCategory(name: string): AppCategory {
  const n = name.toLowerCase();
  if (/tv|android|player|youtivi|max vision|play max|ibo/.test(n)) return "android";
  if (/server|backend|api|worker|daemon|cli/.test(n)) return "server";
  if (/web|site|proxy|painel|gestor|loja|crm|hub|vikunja|dashboard/.test(n)) return "web";
  return "other";
}

export function getAppCategory(app: Application): AppCategory {
  const key = app.name.trim();
  return EXPLICIT_MAP[key] ?? inferCategory(key);
}

/** Agrupa os apps mantendo a ordem original de cada categoria. */
export function groupAppsByCategory(apps: Application[]): { category: AppCategory; apps: Application[] }[] {
  const order: AppCategory[] = ["android", "web", "server", "other"];
  const groups = new Map<AppCategory, Application[]>(order.map((c) => [c, []]));

  for (const app of apps) {
    groups.get(getAppCategory(app))!.push(app);
  }

  return order
    .map((category) => ({ category, apps: groups.get(category)! }))
    .filter((group) => group.apps.length > 0);
}

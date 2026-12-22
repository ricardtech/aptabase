# 📘 Documentação Oficial Completa — Aptabase (Ecossistema Ricard Tech)

> **Versão Documentada**: **`v3.1.7`** (Nova Stack Paralela **Rust `Axum` + Vue 3 `Bun`** + Paginação Real + Paridade 1:1 + PWA Instalável + Limpeza de Erros no ClickHouse)
> **Imagem Docker Oficial**: `alaxricard/aptabase:3.1.7` (`alaxricard/aptabase:latest` via `Dockerfile`)  
> **Repositórios (Triplo-Push)**: GitHub (`ricardtech/aptabase`) · GitLab (`ricard-tech/aptabase`) · Forgejo (`RicardTech/Aptabase`)  
> **Servidor de Produção**: `srv01br` (82.38.28.209) — Dokploy + Postgres Central + Traefik + Cloudflare  
> **Domínio de Produção**: `telemetry.ricardtech.top`  
> **Última Atualização**: 22/12/2026  
> **Público-Alvo**: Fundador/Operador, Engenheiros e **qualquer Assistente de IA** (ChatGPT, Claude, OpenCode, Gemini, Cursor, Windsurf, etc.) que assuma o desenvolvimento ou manutenção deste projeto em uma nova sessão **sem acesso ao histórico de conversas anteriores**.

---

## Índice

1. [Visão Geral e Não-Técnica](#1-visão-geral-e-não-técnica)
2. [Perfis de Usuário e Permissões](#2-perfis-de-usuário-e-permissões)
3. [Arquitetura Geral (Diagrama)](#3-arquitetura-geral-diagrama)
4. [Stack Tecnológica Completa](#4-stack-tecnológica-completa)
5. [Estrutura de Diretórios (Inventário)](#5-estrutura-de-diretórios-inventário)
6. [Servidor ASP.NET Core — Features](#6-servidor-aspnet-core--features)
7. [API Endpoints Completos](#7-api-endpoints-completos)
8. [Pipeline de Ingestão (Contrato Sagrado)](#8-pipeline-de-ingestão-contrato-sagrado)
9. [ClickHouse — Schema, Migrations e Queries](#9-clickhouse--schema-migrations-e-queries)
10. [interface React — Estrutura e Componentes](#10-interface-react--estrutura-e-componentes)
11. [Design System (Estilo Appwrite)](#11-design-system-estilo-appwrite)
12. [Autenticação, Billing e Multi-tenancy](#12-autenticação-billing-e-multi-tenancy)
13. [Alertas Globais e por App (WhatsGo/Telegram)](#13-alertas-globais-e-por-app-whatsgo-e-telegram)
14. [Retenção de Dados (90 dias) e LGPD](#14-retenção-de-dados-90-dias-e-lgpd)
15. [Configuração e Variáveis de Ambiente](#15-configuração-e-variáveis-de-ambiente)
16. [Deploy no Dokploy / srv01br](#16-deploy-no-dokploy--srv01br)
17. [Testes e Validação](#17-testes-e-validação)
18. [Histórico de Versões](#18-histórico-de-versões)
19. [Estado Atual e Próximos Passos](#19-estado-atual-e-próximos-passos)
20. [Guia para IAs — Como Continuar sem Contexto](#20-guia-para-ias--como-continuar-sem-contexto)
21. [Troubleshooting (Problemas Já Resolvidos)](#21-troubleshooting-problemas-já-resolvidos)
22. [Apêndice — Métricas Reais de Código](#apêndice--métricas-reais-de-código)

---

## 1. Visão Geral e Não-Técnica

### 1.1 O que é o Aptabase (Fork Ricard Tech)?

O **Aptabase** é uma plataforma de **telemetria e analytics auto-hospedada (auto-hospedado)**. Neste fork, ele é o **sistema central de observabilidade do ecossistema Ricard Tech**, responsável por coletar, armazenar, processar e exibir métricas de:

- **Aplicativos Android e Android TV** (Play Max, Max Vision, IBO One, IBO Player Pro, YouTivi)
- **Sites e painéis web** (CDN Proxy, Vikunja/Ricard Tasks, Loja de Aplicativos, Omni Gestor, Pay Hub, DeskMax CRM)
- **Serviços servidor** (Pay_Hub servidor, via API)
- **Erros críticos** (fatais) e exceções de todos esses sistemas

**Em linguagem simples**: é o "painel de controle" que responde perguntas como:
- Quantas pessoas usam cada app hoje?
- Quais dispositivos (celular, tablet, Smart TV) estão mais ativos?
- Quais canais/filmes/jogos são mais assistidos no Play Max?
- Quais sites recebem mais visitantes e de onde eles vêm (Google, ChatGPT, direto)?
- Quais erros fatais aconteceram e em qual versão do app?
- Qual a taxa de rejeição (taxa de rejeição) e quantas views cada visita gera?

### 1.2 Por que este fork existe? (Decisão de Negócio)

A empresa evaluaou migrar para o **Appwrite Analytics** (lançado em Nov/2026), que tem um design moderno e bonito. A decisão tomada foi:

> ✅ **NÃO migrar para o Appwrite.** Manter o Aptabase como servidor e **portar apenas o design** do Appwrite para o interface.

**Motivos da decisão:**
1. O Appwrite Analytics é **cloud-first e pago** (free: 50K eventos/30 dias; Pro: $3/100K eventos). O Aptabase auto-hospedado tem **retenção de 90 dias sem custo por evento**.
2. O Appwrite é uma **plataforma BaaS completa** (PHP + Utopia-php + MariaDB + Redis + ClickHouse + workers + Traefik), consumindo vários GB de RAM e armazenamento no VPS. O Aptabase roda em **um único container .NET enxuto (256MB RAM)**.
3. Migrar exigiria **reimplementar** ingestão, ClickHouse, alerts, cards customizados de transmissão/esportes, retenção e todos os SDKs já rodando.
4. O design do Appwrite é **independe da linguagem** — foi possível copiar o visual (tokens, layout, componentes) mantendo o React 18 existente, com **zero risco aos SDKs**.

**Conclusão**: O fork é o Aptabase com visual estilo Appwrite e correções de bugs reais, mantendo 100% de compatibilidade com as aplicações já em produção.

### 1.3 O que mudou neste fork (resumo para operadores)

| Item | Antes (v2.8.6) | Agora (v2.9.1) |
|---|---|---|
| Visual | Aptabase padrão | **Estilo Appwrite** (pink `#f02e65`, fundo `#06080d`) |
| Card "Dispositivos" | Mostrava sessões sob rótulo errado | **3 colunas**: Dispositivos / Sessões / Eventos |
| "Novos Usuários" | Métrica fabricada (`users * 0.4`) | **Removida** |
| Identidade | `user_id` (hash diário) instável | **`install_id`** estável (fallback para MAC/device_id) |
| Retenção | Padrão do upstream | **90 dias configurável** (`EVENTS_RETENTION_DAYS`) |
| Alertas | Por app, travados até clicar em app | **Globais** + override por app, disponíveis na tela principal |
| Erros críticos | Lista comum | **Card em destaque** no painel |
| Fontes de tráfego | Não existia | **Widget de Referrer** (Google, AI, Social, Direto) |
| engajamento | Não existia | **taxa de rejeição + visualizações por visita** |
| properties | Apps soltos | **Agrupados**: Android / Web / Servidor |
| Guia de instalação | Markdown genérico | **trecho de script pronto** com App-Key preenchido — **v2.9.6**: Mantém compatibilidade com `@aptabase/web` para sites externos; o redesign 1:1 Console não afeta SDKs clientes. |

### 1.4 Fluxo Operacional Simplificado

```mermaid
flowchart LR
    A[App Android / Site / Servidor] -->|SDK envia evento| B[telemetry.ricardtech.top/api/v0/event]
    B --> C[Validação + GeoIP + Bot check]
    C --> D[InMemoryEventBuffer]
    D --> E[BackgroundWriter]
    E --> F[(ClickHouse - events)]
    F --> G[Queries Liquid]
    G --> H[API /_stats/*]
    H --> I[Painel React estilo Appwrite]
    E --> J[(PostgreSQL - apps, users, alerts)]
    J --> I
    F --> K[AlertBackgroundService]
    K --> L[WhatsGo / Telegram]
```

---

## 2. Perfis de Usuário e Permissões

### 2.1 Tipos de Usuário

| Perfil | Como é identificado | O que pode fazer |
|---|---|---|
| **Proprietário da Instância** | `is_instance_owner = true` no PostgreSQL | Configurar **Alertas Globais** (`/api/alerts/global`), gerenciar todos os apps, billing |
| **Proprietário do App** | `hasOwnership = true` (tabela `app_shares` / `apps.user_id`) | Ver/editar configurações do app, alertas, exportar, compartilhar |
| **Colaborador (somente leitura)** | Share em `app_shares` sem ownership | Ver painel e stats. **NÃO** pode ler/alterar credenciais de alerta (retorna 403) |
| **Usuário sem app** | Conta recém-criada | Tela de onboarding para criar o primeiro app |

### 2.2 Regra de Segurança Importante (já corrigida)

> ⚠️ **Credenciais de alerta** (WhatsGo/Telegram) só podem ser lidas/alteradas pelo **proprietário do app ou da instância**. Usuários com compartilhamento somente leitura recebem **403**. Isso foi corrigido neste fork (antes podiam sobrescrever tokens).

### 2.3 Responsáveis no Vikunja (MCP)

O projeto usa Vikunja (`plane.ricardtech.top`) para gestão de tarefas. Regras configuradas em `AGENTS.md`:

| Contexto | Responsável padrão | user_id |
|---|---|---|
| Antigravity (IDE) | `bot-antigravity` | 3 |
| **OpenCode (este agente)** | `bot-OpenCode` | 4 |
| Fallback | `AlaxRicard` | 1 |

> ⚠️ **Não criar tarefas com `AlaxRicard` quando estiver usando OpenCode.** O bot do OpenCode (id 4) tem permissão em **todos os projetos** (tabela `users_projects` no `db_vikunja`, `permission = 2`).

---

## 3. Arquitetura Geral (Diagrama)

```mermaid
flowchart TD
    subgraph CLIENTES["Aplicações Cliente (não modificadas)"]
        C1[Play Max - Java/Android]
        C2[Max Vision - Kotlin/Android TV]
        C3[PlayMax Linux - Node.js]
        C4[Pay_Hub - TypeScript/Servidor]
        C5[Sites Web - @aptabase/web]
    end

    subgraph SERVIDOR["srv01br - Dokploy"]
        T[Traefik + Cloudflare<br/>telemetry.ricardtech.top]
        APP[Aptabase .NET 10<br/>alaxricard/aptabase:2.9.2<br/>porta 8080]
        CH[(ClickHouse 23.8<br/>events / error_events)]
        PG[(Postgres Central<br/>db aptabase)]
        R[Redis Central]
        DOZ[Dozzle - logs]
    end

    subgraph ALERTAS["Notificação"]
        W[WhatsGo]
        TG[Telegram]
    end

    C1 --> T
    C2 --> T
    C3 --> T
    C4 --> T
    C5 --> T
    T --> APP
    APP --> CH
    APP --> PG
    APP --> R
    APP --> W
    APP --> TG
    APP --> DOZ
```

### 3.1 Componentes Principais

| Componente | Tecnologia | Função |
|---|---|---|
| **Ingestão** | ASP.NET Core | Recebe eventos/erros, valida, enriquece (GeoIP, OS, bot), enfileira |
| **Buffer** | `InMemoryEventBuffer` + BackgroundWritter | Escrita assíncrona em lotes no ClickHouse |
| **ClickHouse** | 23.8.16.16 | Armazenamento analítico (colunar) com TTL de 90 dias |
| **PostgreSQL** | 18-alpine | Dados relacionais (apps, usuários, alertas, billing, feature flags) |
| **Queries Liquid** | Templates `.liquid` | 23 consultas parametrizadas (com escaping SQL) |
| **interface** | React 18 + Vite 8 + Tailwind 3 | SPA servida pelo próprio .NET em `/wwwroot` |
| **Alertas** | BackgroundService | Resolve global → override por app, envia WhatsGo/Telegram |
| **Deploy** | Dokploy + Traefik + Cloudflare | Orquestração, TLS, proxy reverso |

---

## 4. Stack Tecnológica Completa (`v3.1.0` — Rust + Vue 3 + Bun)

### 4.1 Servidor (`backend_rust/`)

| Item | Tecnologia / Versão | Onde |
|---|---|---|
| Linguagem | **Rust** (Edition 2021) | `backend_rust/Cargo.toml` |
| Framework HTTP | **Axum 0.7** + **Tokio** async runtime | `backend_rust/src/main.rs` |
| PostgreSQL | **SQLx** (pool TLS nativo, queries parametrizadas `$1..$n`) | `backend_rust/src/state.rs`, `apps.rs`, `auth.rs`, `features.rs` |
| ClickHouse | **Reqwest HTTP** (`FORMAT JSON` / `JSONEachRow` sobre HTTPS/TLS) | `backend_rust/src/stats.rs`, `ingestion.rs` |
| Cache & Concorrência | **Moka** (TTL caches) + batching assíncrono de ingestão | `backend_rust/src/state.rs` |
| GeoIP | **maxminddb** (`etc/geoip/GeoLite2-City.mmdb`) | `backend_rust/src/state.rs` |
| Segurança / Auth | **PBKDF2-SHA256** + **JWT HS256** em cookie `HttpOnly` + validação `user_has_app_access` / `is_owner` | `backend_rust/src/auth.rs` |
| Health & Observabilidade | `GET /health`, `GET /api/monitors/databases`, `BandwidthMiddleware` | `backend_rust/src/main.rs`, `features.rs` |

### 4.2 Interface (`frontend_vue/`)

| Item | Tecnologia / Versão | Onde |
|---|---|---|
| Runtime & Bundler | **Bun** + **Vite 6** + `vue-tsc -b` | `frontend_vue/package.json` |
| Framework | **Vue 3** (`<script setup>`, TypeScript estrito) | `frontend_vue/src/views/` |
| Estado & Roteamento | **Pinia** + **Vue Router 4** | `frontend_vue/src/stores/`, `router/` |
| CSS & Design System | **Tailwind CSS** + tokens unificados em **Azul** (`#3b82f6`) + fonte `18px` base | `frontend_vue/src/styles/theme.css` |
| Gráficos & Mapas | **Chart.js 4** + Mapa Mundial SVG com pontos ao vivo | `frontend_vue/src/components/world/` |
| Utilitários | `format.ts` (`Xh Ym` / bytes), `countries.ts` (bandeiras redondas + nomes PT-BR), `useAutoRefresh.ts` | `frontend_vue/src/lib/` |

### 4.3 Infraestrutura & Endpoints Gerenciados

| Item | Configuração / Endpoint | Onde |
|---|---|---|
| Imagem Unificada | `Dockerfile.rust-vue` (`oven/bun:alpine` + `rust:alpine` → runtime leve) | `Dockerfile.rust-vue` |
| PostgreSQL Central | `postgresql://USUARIO:SENHA@pg.ricardtech.top:5432/aptabase?sslmode=require` (TLS Let's Encrypt) | `.env` / Dokploy |
| ClickHouse Central | `https://click.ricardtech.top` (`CLICKHOUSE_DB=aptabase_events`, Cloudflare Tunnel) | `.env` / Dokploy |
| Redis Central (Monitor) | `REDIS_MONITOR_TARGET=redis.ricardtech.top:6379` (usado pelo CDN Proxy e monitorado em `/monitors`) | `.env` / Dokploy |
| Orquestração | Dokploy (`srv01br`) + Traefik + Cloudflare | `srv01br` |

---

## 5. Estrutura de Diretórios (Inventário)

```
Aptabase/
├── CHANGELOG.md                      # Histórico de versões (Keep a Changelog)
├── DOCUMENTACAO_COMPLETA.md          # ESTA documentação (fonte normativa)
├── README.md                         # README com badges e docker-compose de exemplo
├── Dockerfile                        # Multi-stage: server (.NET) + webapp (Bun) + final
├── docker-compose.yml                # Stack auto-hospedado (postgres + clickhouse + aptabase:2.9.1)
├── AGENTS.md / CLAUDE.md             # Regras para IAs (framework Specsfy + Staff Engineer)
├── .specsfy/                         # Contexto do framework Specsfy
├── etc/
│   ├── clickhouse/
│   │   ├── 0001-events.sql           # Schema da tabela events
│   │   ├── 0002-monthly_usage_v1_mv.sql
│   │   ├── 0003-sessions_live_v1.sql
│   │   ├── 0004-add_device_model_to_events.sql
│   │   ├── 0005-error_events.sql
│   │   ├── 0006-add_severity_kind_to_errors.sql
│   │   ├── 0007-sessions_live_v1_device_model.sql
│   │   ├── 0008-add_install_id_to_events.sql
│   │   ├── disable_system_logs.xml   # Config ClickHouse (economia de 3.5GB)
│   │   └── queries/                  # 23 templates .liquid
│   │       ├── top_devices__v2.liquid
│   │       ├── top_n__v2.liquid
│   │       ├── top_props__v2.liquid
│   │       ├── key_metrics__v2.liquid
│   │       ├── key_metrics_periodic__v2.liquid
│   │       ├── traffic_sources__v1.liquid
│   │       ├── engagement__v1.liquid
│   │       └── ... (16 outros)
│   └── geoip/                        # Dados GeoIP locais (coordinates.json)
├── src/
│   ├── Aptabase.csproj               # Projeto .NET 10 (Pkcs pin 10.0.15)
│   ├── Program.cs                    # Entry point, DI, migrations, rate limits, CORS
│   ├── appsettings*.json             # Configurações por ambiente
│   ├── package.json                  # Dependências interface (React, Vite, Tailwind...)
│   ├── Data/
│   │   ├── DbContext.cs              # Conexões Npgsql + ClickHouse
│   │   ├── ClickHouseMigrationRunner.cs  # Aplica *.sql + TTL (filtra .xml)
│   │   ├── NanoId.cs
│   │   └── Migrations/               # FluentMigrator (0019_AddGlobalAlertSettings...)
│   ├── Features/
│   │   ├── Apps/                     # CRUD de apps, shares, requests
│   │   ├── Authentication/           # Identity, OAuth, SuperTokens
│   │   ├── Billing/                  # Stripe/checkout/portal
│   │   ├── Blob/                     # Storage de ícones
│   │   ├── Cache/                    # Cache + Single-Flight
│   │   ├── EnvSettings.cs            # EVENTS_RETENTION_DAYS, STORE_BOT_EVENTS, etc.
│   │   ├── ErrorReporting/           # Ingestão e listagem de erros
│   │   ├── Export/                   # Export S3 / download
│   │   ├── FeatureFlags/             # Feature flags por app
│   │   ├── GeoIP/                    #localização por IP
│   │   ├── Ingestion/                # Eventos (/api/v0/event, /events)
│   │   │   ├── EventsController.cs   # Validação, GeoIP, bot, referrer, install_id
│   │   │   ├── EventBody.cs          # DTO (SystemProps, Props)
│   │   │   └── Buffer/               # TrackingEvent, EventRow, ClickHouseIngestionClient
│   │   ├── Notification/             # AlertSender, AlertBackgroundService, controllers
│   │   ├── Privacy/                  # PurgeDailySalts, LGPD
│   │   ├── Stats/                    # StatsController, StatsQueries, QueryParams
│   │   └── VersionController.cs
│   └── webapp/
│       ├── main.tsx / router.tsx
│       ├── version.ts                # APP_VERSION = v2.9.1
│       ├── atoms/                    # Jotai: date, widgets, location
│       ├── components/               # 27 componentes visuais reutilizáveis
│       ├── features/
│       │   ├── analytics/            # Painel, erros, funis, visualização ao vivo, sessões
│       │   │   ├── dashboard/        # 25 widgets (Device, Country, TrafficSources, Engagement...)
│       │   │   ├── key_metrics/      # Metric, MainChartWidget, MetricsChart
│       │   │   └── query.ts          # funções de API tipadas
│       │   ├── apps/                 # AppSelector, app-categories, WebInstallGuide, AlertSettings
│       │   ├── auth/ billing/ export/ geo/ navigation/ support/ theme/
│       │   └── ...
│       ├── fns/ hooks/ layout/ styles/
│       │   ├── styles/colors.css     # Tokens originais
│       │   └── styles/appwrite-theme.css  # Tokens Appwrite (v2.9.1)
│       └── public/                   # version.json, manifest, sw.js
├── tests/
│   ├── IntegrationTests/             # HealthCheck, Ingestion, Errors, LiveView, Privacy
│   └── UnitTests/                    # NanoId, StringExtensions, EventBody, PiiSanitizer, ErrorsController
└── docs/
    └── DOCUMENTACAO_COMPLETA.md      # Cópia da documentação (sincronizar)
```

---

## 6. Servidor ASP.NET Core — Features

### 6.1 Program.cs (Entry Point)

Responsabilidades:
1. Registrar DI (DbContext, GeoIPClient, IEventBuffer, IIngestionClient, AlertSender, etc.)
2. Configurar CORS (`AllowAny` para ingestão)
3. Configurar Rate Limiting (`EventIngestion`)
4. Executar migrations:
   - PostgreSQL via FluentMigrator (`RunMigrations`)
   - ClickHouse via `ClickHouseMigrationRunner.MigrateUp()` (apenas `*.sql`)
   - `ApplyRetentionPolicy()` (TTL 90 dias)
5. Iniciar background services:
   - `EventBackgroundWritter` (Buffer → ClickHouse)
   - `ErrorBackgroundWritter`
   - `PurgeDailySaltsCronJob` (LGPD)
   - `AlertBackgroundService` (global → app override)
6. Servir a SPA (`wwwroot`) com fallback para `index.html`

### 6.2 Features/Ingestion (Contrato Sagrado)

**Arquivos**: `EventsController.cs`, `EventBody.cs`, `Buffer/TrackingEvent.cs`, `Buffer/EventRow.cs`, `Buffer/ClickHouseIngestionClient.cs`

**Fluxo de um evento** (`POST /api/v0/event`):
1. `ResolveAppKey` → valida `App-Key` header
2. `body.IsValid()` → valida sessionId, timestamp (não passado/futuro), props
3. `IsBotOrCrawler(userAgent)` → se bot, retorna `200 {}` (descarta) — **padrão preservado**
4. `EnrichOperatingSystemAndBrowser()` → infere OS/browser do User-Agent
5. `ResolveClientIpAddress()` → IP real ( considerations: X-Forwarded-For, props "IP do Cliente")
6. `GeoIP.GetClientLocation()` → país/região (com override por props "Cidade"/"Estado"/"País")
7. **Referrer** lido do header `Referer` (Fase 3)
8. `NewTrackingEvent()` → monta `TrackingEvent` (inclui `InstallId`, `Referrer` em stringProps)
9. `_buffer.Add()` → fila em memória
10. `EventBackgroundWritter` → `ClickHouseIngestionClient.BulkSendEventAsync()` (lotes de 1000)

**Campos do `TrackingEvent`** (todos com fallback, nenhum obrigatório novo):
- `AppId`, `EventName`, `Timestamp`, `SessionId`, `OSName`, `OSVersion`, `DeviceModel`, `InstallId`, `Locale`, `AppVersion`, `EngineName`, `EngineVersion`, `AppBuildNumber`, `SdkVersion`, `CountryCode`, `RegionName`, `StringProps`, `NumericProps`, `IsDebug`

> ⚠️ **NENHUM campo obrigatório foi adicionado ao contrato de ingestão.** SDKs antigos continuam funcionando. `install_id` e `Referrer` são opcionais e têm fallback.

### 6.3 Features/Stats

**Arquivo**: `StatsController.cs` + `StatsQueries.cs`

Endpoints de estatística (todos com cache de 20s via `GetOrCreateCachedAsync`):
- `metrics` / `periodic` — KPIs e série temporal
- `top-*` — rankings (country, region, OS, version, device, event, appversion, appbuildnumber)
- `top-devices-detailed` — **3 colunas**: Devices (install_id → MAC → device_id → user_id), Sessions, Events
- `top-props` — propriedades string/numéricas agregadas
- `traffic-sources` — **novo (v2.9.1)**: fontes de tráfego via Referrer
- `engajamento` — **novo (v2.9.1)**: taxa de rejeição e visualizações por visita
- `live-*` — sessões ao vivo (última hora)
- `historical-sessions` — histórico de sessões

### 6.4 Features/Notification (Alertas)

**Arquivos**: `AlertSender.cs`, `AlertBackgroundService.cs`, `AlertsController.cs`, `GlobalAlertsController.cs`

Ver seção 13 para detalhes.

### 6.5 Features/ErrorReporting

- Ingestão em `/api/v0/error`
- Campos: `severity` (fatal, erro, alerta), `kind` (tratado, nao_tratado), `errorType`, `errorMessage`, `stackTrace`, `metadata`
- Sanitização de PII (`PiiSanitizer.cs`)
- Quota por app
- API `/api/v0/apps/{appId}/errors` com filtro `severity=fatal` (usado pelo Card de Erros Críticos)

---

## 7. API Endpoints Completos

### 7.1 Ingestão (pública, App-Key)

| Método | Endpoint | Descrição |
|---|---|---|
| POST | `/api/v0/event` | Evento único |
| POST | `/api/v0/events` | Lote (até 25 eventos) |
| POST | `/api/v0/error` | Reporte de erro |
| GET | `/api/v0/feature-flags` | Feature flags do app |
| GET | `/api/v0/feature-flags/{key}` | Flag específica |
| OPTIONS | `/api/v0/event`, `/events` | CORS preflight |

### 7.2 Stats (autenticado)

| Endpoint | Descrição |
|---|---|
| `/api/_stats/metrics` | KPIs (current + previous) |
| `/api/_stats/periodic` | Série temporal |
| `/api/_stats/top-countries` | Países |
| `/api/_stats/top-regions` | Regiões |
| `/api/_stats/top-operatingsystems` | Sistemas operacionais |
| `/api/_stats/top-osversions` | Versões de OS |
| `/api/_stats/top-devices` | Dispositivos (legado) |
| `/api/_stats/top-devices-detailed` | **Dispositivos/Sessões/Eventos** |
| `/api/_stats/top-events` | Eventos |
| `/api/_stats/top-appversions` | Versões do app |
| `/api/_stats/top-appbuildnumbers` | Build numbers |
| `/api/_stats/top-props` | Propriedades |
| `/api/_stats/traffic-sources` | **Fontes de tráfego (v2.9.1)** |
| `/api/_stats/engajamento` | **engajamento (v2.9.1)** |
| `/api/_stats/live-geo` | Geo ao vivo |
| `/api/_stats/live-sessions` | Sessões ao vivo |
| `/api/_stats/live-session-details` | Detalhes da sessão |
| `/api/_stats/historical-sessions` | Sessões históricas |

### 7.3 Apps / Auth / Alertas / Billing / Export

| Endpoint | Descrição |
|---|---|
| `/api/_apps` (GET/POST) | Listar/criar apps |
| `/api/_apps/{appId}` (GET/PUT/DELETE) | App específico |
| `/api/_apps/{appId}/shares` | Compartilhamento |
| `/api/_apps/{appId}/requests` | Solicitações de acesso |
| `/api/_app-requests` | Solicitações (global) |
| `/api/_auth/*` | login, register, github, google, me, signout, password, providers |
| `/api/alerts/global` (GET/PUT) | **Alertas globais (owner da instância)** |
| `/api/alerts/global/test-whatsgo`, `test-telegram` | Testes globais |
| `/api/apps/{appId}/alerts` (GET/PUT) | Alertas por app (override) |
| `/api/apps/{appId}/alerts/test-*` | Testes por app |
| `/api/_billing`, `/checkout`, `/portal`, `/historical` | Stripe |
| `/api/_export/download`, `/usage` | Exportação |
| `/api/apps/{appId}/export/s3*` | Export S3 |
| `/api/_flags*` | Feature flags |

---

## 8. Pipeline de Ingestão (Contrato Sagrado)

### 8.1 Formato do dados enviados (`POST /api/v0/event`)

```json
{
  "timestamp": "2026-12-05T01:00:00Z",
  "sessionId": "sessao-ou-uuid",
  "eventName": "Reproduzir Canal",
  "systemProps": {
    "isDebug": false,
    "osName": "Android TV",
    "osVersion": "12",
    "deviceModel": "Multilaser Android TV",
    "appVersion": "7.0.5",
    "appBuildNumber": "70005",
    "sdkVersion": "aptabase-kotlin@0.1.4",
    "locale": "pt-BR"
  },
  "props": {
    "install_id": "hash-estavel-do-aparelho",
    "Código do Dispositivo": "AA:BB:CC:DD",
    "Canal": "Premiere Clubes",
    "IP do Cliente": "177.x.x.x"
  }
}
```

> **Nota**: `props` é `JsonDocument` e é dividido em `string_props` e `numeric_props` no ClickHouse. Chaves especiais (`IP do Cliente`, `Cidade`, `Estado`, `País`, `Provedor`, `install_id`, `Referrer`) têm tratamento no servidor.

### 8.2 Resolução da Identidade do Dispositivo

Cascata usada em `top_devices__v2.liquid` (e no `ExtractInstallId` do servidor):

```
install_id (coluna física, materializada na ingestão)
  → JSON string_props['install_id']
  → JSON string_props['Código do Dispositivo']
  → JSON string_props['device_id']
  → JSON string_props['DeviceId']
  → user_id (hash diário IP|UA — último recurso)
```

> ⚠️ **`session_id` NÃO conta dispositivos.** Ele é gerado no cliente e muda por abertura/timeout. `user_id` é hash diário (aparelho-dia). O `install_id` é a identidade estável.

### 8.3 Clientes que enviam (todos fora do repo, não modificados pelo redesign)

| Cliente | Arquivo | Linguagem | `install_id` |
|---|---|---|---|
| Play Max v7 | `APK/PlayMax_v7/.../AptabaseClient.java` | Java | ✅ (deviceId/MAC) |
| Max Vision | `APK/Max_Vision/.../TelemetryManager.kt` | Kotlin | ✅ (Android ID hash) |
| PlayMax Native | `APK/PlayMax_Native/.../AptabaseTelemetry.kt` | Kotlin | ✅ (DeviceHelper.getDeviceId) |
| PlayMax Linux | `APK/PlayMax_Linux/src/telemetry.js` | Node.js | ✅ (/etc/machine-id hash) |
| Pay_Hub servidor | `Projetos/Pay_Hub/servidor/src/services/telemetry/aptabase.ts` | TypeScript | ✅ (machine-id hash) |
| Sites web | `@aptabase/web` | JS | via trecho de script (compatível v2.9.6) — **Nota**: O redesign 1:1 Appwrite Console não alterou o SDK cliente; o `@aptabase/web` continua funcionando como antes. Os novos screens (Analytics/Activity/Usage/Monitors) são pages internas do painel, não substitutos do SDK web. |

> **Todos continuam funcionando sem alteração** — o redesign foi 100% interface e o Fase 3 adicionou apenas campos opcionais.

---

## 9. ClickHouse — Schema, Migrations e Queries

### 9.1 Tabelas

| Tabela | Migration | Colunas principais |
|---|---|---|
| `events` | `0001` + `0004` + `0008` | app_id, timestamp, event_name, user_id, session_id, os_name, os_version, device_model, install_id, locale, app_version, app_build_number, engine_name, engine_version, sdk_version, country_code, region_name, city, string_props, numeric_props, ttl, is_debug |
| `error_events` | `0005` + `0006` | app_id, timestamp, error_type, error_message, stack_trace, severity, kind, ... |
| `monthly_usage_v1_mv` | `0002` | Materialized View de contagem mensal |
| `sessions_live_v1` | `0003` + `0007` | View de sessões ao vivo (última hora, com device_model) |

### 9.2 Migrations (runner idempotente)

`ClickHouseMigrationRunner.MigrateUp()`:
- Lê **apenas `*.sql`** (`Directory.GetFiles(pathToMigrations, "*.sql")`) — corrigido na v2.9.0 para não executar o `disable_system_logs.xml` como SQL
- Executa em ordem alfabética (`0001` → `0008`)
- Idempotente (`ADD COLUMN IF NOT EXISTS`, `CREATE TABLE IF NOT EXISTS`)
- Depois aplica `ApplyRetentionPolicy()` (TTL)

### 9.3 TTL / Retenção

```sql
ALTER TABLE events MODIFY TTL toDateTime(ttl) + INTERVAL 90 DAY DELETE;
ALTER TABLE error_events MODIFY TTL toDateTime(ttl) + INTERVAL 90 DAY DELETE;
```

Configurável por `EVENTS_RETENTION_DAYS` (default 90). A coluna `ttl` é preenchida na linha (`EventRow.TTL`, `ErrorRow.TTL`).

### 9.4 Queries Liquid (23 arquivos)

| Query | Uso |
|---|---|
| `key_metrics__v2` | KPIs (corrigido off-by-one: `+1` dia) |
| `key_metrics_periodic__v2` | Série temporal |
| `top_n__v2` | Rankings dinâmicos (normalização de device_model, LIMIT 100) |
| `top_devices__v2` | 3 colunas de dispositivos (install_id → cascata) |
| `top_props__v2` | Agregação combinada string/numeric (LIMIT 5000) |
| `traffic_sources__v1` | **Novo**: fontes de tráfego (Referrer) |
| `engagement__v1` | **Novo**: taxa de rejeição, visualizações por visita |
| `live_sessions__v1`, `live_session_details__v1`, `live_geo__v1` | Ao vivo |
| `get_errors__v1`, `get_error_count__v1`, `get_error_by_id__v1`, `get_error_types__v1` | Erros |
| `historical_sessions__v1` | Sessões históricas |
| `billing_*`, `monthly_usage__v1` | Billing |

> ⚠️ `ClickHouseQueryClient.FormatArg` já aplica `ClickHouseSql.Escape` — **não escapar duas vezes**.

### 9.5 Configuração de Memória (economia de 3.5GB)

`etc/clickhouse/disable_system_logs.xml` (montado pelo docker-compose em `/etc/clickhouse-server/config.d/`):
- Remove logs de sistema (trace, metric, query, part, session, opentelemetry, etc.)
- `mark_cache_size = 64MB`, `uncompressed_cache_size = 32MB`
- `max_concurrent_queries = 32`
- **Importante**: arquivo é XML de configuração, **não é migration SQL**. Nunca deve ser executado como query.

---

## 10. interface React — Estrutura e Componentes

### 10.1 Rotas principais

| Rota | Página |
|---|---|
| `/` | Home (lista de apps / onboarding) |
| `/auth` | Login/registro |
| `/{appId}/` | **painel** |
| `/{appId}/live` | Visualização ao vivo |
| `/{appId}/sessions` | Usuários e sessões |
| `/{appId}/funnels` | Funis de conversão |
| `/{appId}/errors` | Erros e falhas |
| `/{appId}/export` | Exportar |
| `/{appId}/instructions` | Guia de instalação |
| `/{appId}/settings` | Configurações (alertas, geral, danger zone) |
| `/{appId}/live/{sessionId}` | Detalhes da sessão |
| `/{appId}/analytics` | **Analytics** — Cards de métricas, seletor de período, gráfico atividade, apps grid |
| `/{appId}/activity` | **Activity** — Trilha de auditoria com sessões recentes |
| `/{appId}/usage` | **Usage** — Abas Requests/Bandwidth/Compute/Realtime/Webhooks, seletores de tempo |
| `/{appId}/monitors` | **Monitors** — Status HTTP, checks, métricas em tempo real |

### 10.2 Componentes visuais (`src/webapp/components/`)

Accordion, Alert, Badge, Button, Chart, Command, Dialog, EmptyState, ErrorState, GrowthIndicator, Label, LazyLoad, LoadingState, Markdown, Page, PingSignal, Popover, PwaPrompt, RegionFlag, Select, Switch, Tabs, TextInput, ToggleGroup, Tooltip, UpdateNotifier.

### 10.2.1 NavMenu — Menu lateral (100% PT-BR)

| Item | Label PT-BR | Rota | Observação |
|---|---|---|---|
| Início | `Início` | `/` | |
| Observabilidade | `Observabilidade` | — | Categoria |
| Análise | `Análise` | `/{appId}/analytics` | Novo v2.9.6 |
| Atividade | `Atividade` | `/{appId}/activity` | Novo v2.9.6 |
| Uso | `Uso` | `/{appId}/usage` | Novo v2.9.6 |
| Monitores | `Monitores` | `/{appId}/monitors` | Novo v2.9.6 |
| Aplicativo | `Aplicativo` | — | Categoria |
| Painel | `Painel` | `/{appId}/` | |
| Visualização ao Vivo | `Visualização ao Vivo` | `/{appId}/live` | |
| Usuários e Sessões | `Usuários e Sessões` | `/{appId}/sessions` | |
| Funis de Conversão | `Funis de Conversão` | `/{appId}/funnels` | |
| Erros e Falhas | `Erros e Falhas` | `/{appId}/errors` | |
| Exportar | `Exportar` | `/{appId}/export` | |
| Instruções | `Instruções` | `/{appId}/instructions` | |
| Configurações | `Configurações` | `/{appId}/settings` | |

### 10.3 Widgets do painel (`src/webapp/features/analytics/dashboard/`)

| Widget | Função |
|---|---|
| `DeviceWidget` | Tabela Dispositivos/Sessões/Eventos |
| `CountryWidget`, `OSWidget`, `VersionWidget` | Rankings geográficos/OS/versão |
| `EventWidget` | Top eventos |
| `TopEventProps` | Top propriedades |
| `SportsWidget`, `VodMediaWidget` | transmissão (Play Max) — canais, filmes, jogos |
| `RealtimeGaugeCard` | Ao vivo |
| `CriticalErrorsCard` | **Erros fatais em destaque** |
| `TrafficSourcesWidget` | **Fontes de tráfego (v2.9.1)** |
| `EngagementWidget` | **taxa de rejeição + visualizações por visita (v2.9.1)** |
| `MainChartWidget`, `EventsChartWidget` | Gráficos |
| `WidgetContainer` | Container arrastável (dnd-kit) dos cards |

---

## 10.4 Script Tag vs SDK — Entendendo as Duas Formas de Rastreamento

O Aptabase oferece **duas formas complementares** de integrar rastreamento ao seu projeto. É importante entender a diferença para escolher a melhor abordagem para cada caso:

### 10.4.1 Script Tag (HTML `<script>`)

**O que é:** Um bloco de código JavaScript hospedado no domínio do Aptabase que é incluído no `<head>` do seu site.

**Como implementar:** Adicione uma única vez no layout global do seu site (ex: `public/index.html` em Astro/Vite, `layouts/navbar.astro` em Astro, etc.):

```html
<script src="https://telemetry.ricardtech.top/scripts/aptabase.js"
        appKey="SEU_APP_KEY_AQUI"
        async defer>
</script>
```

**Vantagens:**
- ✅ **Zero código no repositório** — o script é externo, não bagunça seu `package.json`
- ✅ **Rastreamento automático de páginaview** — toda navegação é tracked automaticamente
- ✅ **Compatível com qualquer tecnologia** — funciona em HTML puro, Astro, Vue, React, Next.js, PHP, etc.
- ✅ **Mais seguro** — não há segredos expostos no código fonte do cliente
- ✅ **Manutenção zero** — atualizações são no servidor Aptabase, não no cliente

**Limitações:**
- ⚠️ Apenas tracks eventos básicos e páginaviews
- ⚠️ Menos controle sobre dados do sistema (OS, device model requer SDK)
- ⚠️ Não funciona para rastreamento de apps nativos (Android/iOS) — precisa de SDK nativo

**Quando usar:**
- Sites institucionais, blogs, landing pages
- Projetos onde não quer instalar npm packages
- Projetos multi-tecnologia (existe um site React + outro Vue + outro HTML puro)
- Ququer rastreamento rápido sem configurar build tools

---

### 10.4.2 SDK (Package Manager)

**O que é:** Um pacote npm/bun/piper que é instalado no seu projeto e inicializado via código.

**Como implementar:** Depende da tecnologia:

| Tecnologia | Comando Instalação |
|---|---|
| **React / Next.js / Remix** | `bun add @aptabase/react` |
| **Vue / Nuxt.js** | `bun add @aptabase/vue` ou `@aptabase/nuxt` |
| **Python** | `pip install aptabase` |
| **Android (Kotlin)** | `implementation("com.aptabase:aptabase-kotlin:...")` no `build.gradle.kts` |
| **Swift (iOS)** | Swift Package Manager: `https://github.com/aptabase/aptabase-swift` |
| **Flutter** | `flutter pub add aptabase_flutter` |
| **Tauri** | `bun add @aptabase/tauri` + plugin Rust |
| **Electron** | `bun add @aptabase/electron` |
| **React Native** | `bun add @aptabase/react-native` |
| **.NET MAUI** | `dotnet add package Aptabase.Maui` |
| **Unity** | Via UPM: `https://github.com/aptabase/aptabase-unity.git` |
| **NativeScript** | `ns plugin add nativescript-aptabase` |

**Vantagens:**
- ✅ **Controle total** — pode trackEvents customizados com propriedades complexas
- ✅ **Dados do sistema completos** — OS, device model, browser, resolução, etc.
- ✅ **Eventos avançados** — funis, conversões, propriedades de usuário identificadas
- ✅ **Funciona para apps nativos** — Android, iOS, Flutter, React Native, Tauri, Electron
- ✅ **Mais flexibilidade** — pode enviar dados estruturados, metadados, etc.

**Limitações:**
- ⚠️ Requer instalação no projeto (`package.json`, `Cargo.toml`, `build.gradle.kts`, etc.)
- ⚠️ Mais código no repositório (mas é código aberto e bem testado)
- ⚠️ Para React/Vite/Astro: precisa configurar o `AptabaseProvider` no layout raiz

**Quando usar:**
- Aplicações web complexas que precisam de dados detalhados
- Apps móveis (Android/iOS/Flutter/React Native)
- Apps desktop (Tauri, Electron)
- Quando precisam de propriedades customizadas em eventos (ex: `trackEvent("compra", { produto_id, valor, cliente_tier })`)
- Quando a equipe já usa build tools (bun, pip, dotnet, flutter, etc.)

---

### 10.4.3 Quando Usar Os Dois Juntos?

**Sim!** As duas abordagens são **complementares**, não exclusivas. Você pode usar as duas ao mesmo tempo:

```html
<!-- No <head> do seu site: Script Tag → rastreia páginaview automaticamente -->
<script src="https://telemetry.ricardtech.top/scripts/aptabase.js"
        appKey="SEU_APP_KEY_AQUI"
        async defer>
</script>

<!-- No seu componente React root: SDK → rastreia eventos customizados -->
<AptabaseProvider appKey="SEU_APP_KEY_AQUI">
  {children}
</AptabaseProvider>
```

**Isso funciona porque:**
- O **script tag** envia `page_view` toda vez que a URL muda
- O **SDK** permite que você envie eventos customizados (`trackEvent("comprar", {...})`), dados do sistema avançados, e tenha mais controle

**Exemplo prático para um site Vue + painel admin:**
1. **Script tag** no `index.html` → rastreia visitas das páginas públicas
2. **SDK `@aptabase/vue`** no componente raiz → rastreia ações do painel admin (login, operações, etc.)

---

### 10.4.4 Resumo Comparativo

| Característica | Script Tag | SDK |
|---|---|---|
| **Instalação** | `<script>` no HTML | `bun add / pip / dotnet / flutter` etc. |
| **Arquivos no repo** | Nenhum (externo) | Sim (dependências) |
| **Páginaview auto** | ✅ Sim | ✅ Sim (se configurado) |
| **Eventos customizados** | ⚠️ Limitado | ✅ Completo |
| **Dados do sistema** | ⚠️ Básico | ✅ Completo (OS, device, browser) |
| **Funciona em apps nativos** | ❌ Não | ✅ Sim (Android, iOS, etc.) |
| **Manutenção** | Zero (servidor) | Atualizar dependências |
| **Melhor para...** | Sites institucionais, blogs, multiplataforma | Apps web complexas, apps móveis/desktop |

---

### 10.4.5 Resumo para Desenvolvedores

> **Script Tag** = Rastreamento básico, rápido, sem configurar nada no projeto. Use para sites simples, blogs, landing pages ou como complemento ao SDK.

> **SDK** = Rastreamento avançado, com controle total sobre eventos e dados. Use para aplicações web complexas, apps móveis/desktop, quando precisam de propriedades customizadas nos eventos.

> **Os dois juntos** = O melhor dos dois mundos. Script tag rastreia páginaviews automaticamente; SDK envia eventos customizados e dados detalhados.

### 10.4 Hooks e estado

- `useAnalyticsQueries.ts` — hooks compartilhados (`useTopEventPropsQuery`, `useTopEventsQuery`) com `queryKey` unificada e `staleTime` 30s
- `date-atoms.ts` — filtros de data (startDateIso, endDateIso, granularity)
- `widgets-atoms.ts` — configuração dos widgets por app (minimizar/remover/ordenação)
- `CurrentFilters.tsx` — chips dos filtros ativos (inclui `deviceModel`)

---

## 11. Design System (Estilo Appwrite)

### 11.1 Tokens (`src/webapp/styles/appwrite-theme.css`)

| Variável | Light | Dark | Uso |
|---|---|---|---|
| `--background` | `240 20% 99%` | `222 37% 4%` (#06080d) | Fundo geral |
| `--card` | `0 0% 100%` | `222 30% 8%` (#12161f) | Superfície de cards |
| `--primary` / `--ring` | `336 100% 59%` | `336 100% 64%` | **Pink #f02e65** |
| `--radius` | `0.75rem` | `0.75rem` | Cantos arredondados |
| `--accent` | `336 100% 96%` | `336 60% 16%` | Realce de itens ativos |

### 11.2 Convenções aplicadas

- Sidebar: itens com `rounded-lg`, `py-2.5 px-3`, `gap-3`, realce rosa no ativo (`bg-accent text-accent-foreground`)
- Categorias: labels `uppercase tracking-wider text-[10px]`
- KPI cards: `rounded-xl border bg-card px-5 py-4`, número `text-3xl`, barra rosa no topo quando ativo
- Títulos: `PageHeading` `text-[28px] font-semibold`
- Grid do painel: cards `rounded-xl shadow-sm hover:shadow-md`

> ⚠️ **As variáveis CSS mantêm os mesmos nomes de `colors.css`.** Isso garante que nenhum componente quebre. O `appwrite-theme.css` é importado **depois** do `colors.css` em `index.css` (sobrescreve os valores).

---

## 12. Autenticação, Billing e Multi-tenancy

### 12.1 Autenticação

- ASP.NET Core Identity + cookies
- OAuth: Google e GitHub (`/api/_auth/google`, `/github`)
- SuperTokens (Material required)
- Password change, register, signin, signout, account delete (LGPD)

### 12.2 Multi-tenancy

- Cada **app** é um tenant lógico (`app_id` nas tabelas do ClickHouse)
- Compartilhamento via `app_shares` (email + ownership flag)
- `app_requests` para solicitações de acesso
- `HasReadAccessToAppFilter` valida acesso em rotas `/api/apps/{appId}/...`
- `IAppScopedRequest` para endpoints com `appId`

### 12.3 Billing

- Stripe checkout/portal (`/api/_billing/*`)
- `monthly_usage_v1_mv` (ClickHouse) para contagem de eventos por app
- Plano free/pago por número de eventos

---

## 13. Alertas Globais e por App (WhatsGo/Telegram)

### 13.1 Modelo de dados (Postgres)

| Tabela | Colunas principais |
|---|---|
| `platform_alert_settings` | `id=1` (singleton), whatsgo_url/instance/token/phone/enabled, telegram_bot_token/chat_id/enabled, notify_critical_errors, notify_daily_summary |
| `app_alert_settings` | `app_id`, mesmas colunas + **`use_global` (default false)** |

### 13.2 Regra de resolução

```
AlertBackgroundService:
  LEFT JOIN apps a + app_alert_settings s
  → se s.use_global = true → usa platform_alert_settings (id=1)
  → se s.use_global = false → usa config própria do app
```

> ⚠️ **Apps existentes permanecem `use_global = false`** na migration `0019_AddGlobalAlertSettings` — evita desligar alertas ao atualizar.

### 13.3 Segurança (corrigida neste fork)

- `GET/PUT /api/alerts/global` → somente **owner da instância**
- `GET/PUT /api/apps/{appId}/alerts` → somente **owner do app** (403 para shared-read)
- `AlertSender.cs` centraliza o transporte (sem duplicação)

### 13.4 UI

- Aba **"Alertas Globais"** em Settings (visível sem entrar em nenhum app)
- Switch **"Usar configuração global"** em AlertSettings
- Botões de teste WhatsGo/Telegram (global e por app)

### 13.5 Monitores (v2.9.2, escopo enxuto)

- **Tabelas**: `monitors` (config) e `monitor_history` (histórico) — globais, sem vínculo com app.
- **`MonitorBackgroundService`**: checa endpoints HTTP a cada 1 minuto; em falha, notifica WhatsGo/Telegram com as credenciais globais.
- **Endpoints**: `/api/monitors` (GET/POST/PUT/DELETE) e `/api/monitors/{id}/history` — somente proprietário da instância.
- **UI**: aba **Monitores** nas Configurações (nome + URL, status Online/Falha, remoção).
- **Alertas por limite de uso**: não implementados neste escopo (evita consultas agregadas novas).
- **Humans vs bots**: **não implementado** — bots continuam descartados na ingestão (zero aumento de disco no ClickHouse).

---

## 14. Retenção de Dados (90 dias) e LGPD

### 14.1 Retenção

- `EnvSettings.EventsRetentionDays` (default **90**, configurável via `EVENTS_RETENTION_DAYS`)
- Aplicada em:
  - `EventRow.TTL` / `ErrorRow.TTL` (linha gravada com `now() + INTERVAL N DAY`)
  - `ClickHouseMigrationRunner.ApplyRetentionPolicy()` (`ALTER TABLE ... MODIFY TTL` no boot)

### 14.2 LGPD / Privacidade

- **Sem cookies**: identidade via hash de IP+UA+salt diário (`DailyUserHasher`)
- `PurgeDailySaltsCronJob` remove salts antigos
- `PiiSanitizer` remove PII de stacks de erro
- `/api/_auth/account/delete` para exclusão de conta
- `data_protection_keys` (PostgreSQL) para criptografia

---

## 15. Configuração e Variáveis de Ambiente

| Variável | Default / Exemplo | Uso |
|---|---|---|
| `DATABASE_URL` / `CONNECTION_STRING` | `postgresql://user:pass@pg.ricardtech.top:5432/aptabase?sslmode=require` | PostgreSQL Central (TLS) |
| `CLICKHOUSE_URL` | `https://click.ricardtech.top` | ClickHouse Central (HTTPS) |
| `CLICKHOUSE_DB` | `aptabase_events` | Banco ClickHouse de eventos |
| `CLICKHOUSE_USER`, `CLICKHOUSE_PASSWORD` | — | Credenciais ClickHouse |
| `REDIS_MONITOR_TARGET` / `REDIS_URL` | `redis.ricardtech.top:6379` | Monitoramento de latência/disponibilidade do Redis Central |
| `AUTH_SECRET` / `JWT_SECRET` | — | Assinatura de tokens de sessão |
| `PORT` | `8080` (container) / `8085` (local) | Porta HTTP do servidor Rust Axum |
| `EVENTS_RETENTION_DAYS` | `90` | Retenção de eventos/erros |
| `TZ` | `America/Sao_Paulo` | Fuso horário |

> ⚠️ **Nunca versionar `.env` ou credenciais.** O `docker-compose.yml` do projeto usa `${VAR}` com `.env` separado (regra do AGENTS.md).

---

## 16. Deploy no Dokploy / srv01br

### 16.1 Localização no servidor

```
/etc/dokploy/compose/analytics-aptabase-kvcjxo/code/
├── docker-compose.yml       # usa Dockerfile.rust-vue / imagem oficial
└── .env                     # variáveis de ambiente (fora do Git)
```

Container: `analytics-aptabase-kvcjxo-aptabase-1` (porta `8080` → Traefik → Cloudflare → `telemetry.ricardtech.top`).

### 16.2 Build e Push da Nova Stack (`Dockerfile` principal = Rust + Vue 3)

```bash
cd /home/alaxricard/Documentos/Projetos/Aptabase
docker build --target final -t alaxricard/aptabase:3.1.2 -t alaxricard/aptabase:latest .
docker push alaxricard/aptabase:3.1.2
docker push alaxricard/aptabase:latest
```

### 16.3 Triplo-Push Git (GitHub + GitLab + Forgejo)

```bash
cd /home/alaxricard/Documentos/Projetos/Aptabase
/home/alaxricard/Documentos/.agents/scripts/ricard-release.sh v3.1.0 "Migração Rust Axum + Vue 3 + Bun"
```

---

## 17. Testes e Validação

### 17.1 Comandos de Validação (`v3.1.0`)

```bash
# Backend Rust (testes unitários + compilação sem warnings)
cd /home/alaxricard/Documentos/Projetos/Aptabase/backend_rust
cargo test --offline && cargo build --offline

# Frontend Vue 3 + TypeScript + Vite (via Bun)
cd /home/alaxricard/Documentos/Projetos/Aptabase/frontend_vue
bun run build

# Execução local na porta 8085 conectada aos bancos TLS centrais
cd /home/alaxricard/Documentos/Projetos/Aptabase
set -a && source .env && set +a
./backend_rust/target/debug/aptabase-backend
```

### 17.2 Testes automatizados

| Projeto | Cobertura |
|---|---|
| `tests/UnitTests` | NanoId, StringExtensions, EventBody, LocaleFormatter, PiiSanitizer, ErrorsControllerQuota, HttpExtensions |
| `tests/IntegrationTests` | HealthCheck, Ingestion, Errors, LiveView, AppAccess, PrivacyQueries |

> ⚠️ **Pendência conhecida**: `ErrorsControllerQuotaTests.cs` precisa de ajuste na assinatura do construtor (adicionar `Mock.Of<GeoIPClient>()`) para a suíte UnitTests compilar 100%.

### 17.3 Validação das queries (ClickHouse descartável)

```bash
docker run -d --name aptabase-ch-test \
  -e CLICKHOUSE_DB=default -e CLICKHOUSE_USER=default -e CLICKHOUSE_PASSWORD=test \
  clickhouse/clickhouse-server:23.8.16.16-alpine
# aplicar 0001, 0004, 0008 e executar queries com params substituídos
```

---

## 18. Histórico de Versões

| Versão | Data | Resumo |
|---|---|---|
| `v2.8.6` | 28/11/2026 | Correção de serialização `undefined`/`null` em `api.ts` |
| `v2.8.7` | 04/12/2026 | install_id, off-by-one, retenção 90d, alertas globais, remoção "Novos Usuários" |
| `v2.8.8` | (intermediária) | Ajustes internos |
| `v2.8.9` | 05/12/2026 | Filtro `*.sql` no migration runner (correção do XML) |
| `v2.9.0` | 05/12/2026 | Build `--target final` (correção do restart loop / 502) |
| **`v2.9.2`** | **05/12/2026** | **Redesign estilo Appwrite (3 fases) + novas métricas** |

### 18.1 Regra de versão (AGENTS.md)

> Ao chegar no patch `.9` (ex: `v2.8.9`), a próxima versão **incrementa o minor e zera o patch** (`v2.9.0`). Nunca usar `.10`, `.11`.

---

## 19. Estado Atual e Próximos Passos

### 19.1 Estado atual (`08/12/2026` — `v3.1.2`)

- ✅ **Nova stack `backend_rust/` + `frontend_vue/` compilada, testada e validada localmente em `http://localhost:8085`**
- ✅ **Conectada aos endpoints TLS gerenciados:** PostgreSQL (`pg.ricardtech.top:5432?sslmode=require`), ClickHouse (`https://click.ricardtech.top`, banco `aptabase_events`) e monitor Redis (`redis.ricardtech.top:6379`)
- ✅ **Visual 1:1 unificado em Azul (`--aw-primary: 217 91% 60%`)**, fonte global legível (`html 18px`), sidebar fixa/recolhível, bandeiras redondas + nome completo do país, filtro padrão `Últimas 24 horas`, auto-refresh 1:1 com produção e timeline de sessão decodificada
- ✅ **Backend Rust com 0 warnings** (`cargo test --offline`: 4/4 passando) e auditoria de segurança (SQLx parametrizado, checks `user_has_app_access` / `is_owner`, zero segredos no código)

### 19.2 Próximos passos (cutover de produção)

1. **Commit + Tag + Triplo-Push** via `ricard-release.sh` (`v3.1.0`)
2. **Build + Push** da imagem `Dockerfile.rust-vue` (`alaxricard/aptabase:3.1.0` / `:latest`)
3. **Cutover no Dokploy (`srv01br`)** e validação de `https://telemetry.ricardtech.top/health` (`{"engine":"rust-axum","status":"ok"}`)

### 19.3 Backlog Futuro (não bloqueante)

- Corrigir assinatura de `ErrorsControllerQuotaTests.cs` (GeoIPClient mock)
- Migrar ícones de `@tabler/icons-react` para `lucide-react` (reduzir bundle)
- Considerar `STORE_BOT_EVENTS=true` + card "Humans vs bots" (exige registrar bots, com custo de disco)
- Portar design do Appwrite para o `Painel_Unificado` APK (PWA encapsulado)

---

## 20. Guia para IAs — Como Continuar sem Contexto

### 20.1 Regras obrigatórias (AGENTS.md)

1. **Banner obrigatório** na primeira linha de toda resposta (Staff & Principal Engineer)
2. **Ler `.specsfy/Spec.md`** antes de trabalhar com specs/tarefas
3. **Vikunja**: toda tarefa técnica deve ser registrada; responsável padrão no OpenCode = `bot-OpenCode` (id 4)
4. **Triplo-push** obrigatório em commits (GitHub/GitLab/Forgejo)
5. **Nunca versionar `.env`/credenciais**; validar `.gitignore`
6. **Verificação pós-edição** obrigatória (tsc/build/dotnet build)

### 20.2 O que NÃO fazer (armadilhas já descobertas)

| ❌ Não fazer | ✅ Fazer |
|---|---|
| `docker build --target server` | `docker build --target final` |
| Executar `.xml` como migration SQL | Filtrar apenas `*.sql` no runner |
| Escapar SQL duas vezes (`FormatArg` já escapa) | Passar valor cru ao `NamedQueryAsync` |
| Agrupar/filtrar `device_model` cru | Normalizar (`lowerUTF8(trimBoth(replaceRegexpAll(...)))`) |
| Contar dispositivos por `session_id` | Usar `install_id` → cascata |
| Criar tarefa Vikunja com AlaxRicard no OpenCode | Usar `bot-OpenCode` (id 4) |
| Mudar dados enviados de ingestão | Campos novos sempre opcionais com fallback |
| Migrar para Appwrite/Utopia-php | Manter Aptabase + design Appwrite |
| Separar "Mobile" de "Android TV" | Agrupar como "Aplicativos Android" |

### 20.3 Comandos úteis (copiar/colar)

```bash
# Validar interface
cd /home/alaxricard/Documentos/Projetos/Aptabase/src
./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/vite build

# Validar servidor
docker run --rm -v /home/alaxricard/Documentos/Projetos/Aptabase:/work -w /work/src \
  mcr.microsoft.com/dotnet/sdk:10.0 sh -c "dotnet restore -a amd64 >/dev/null && dotnet build --no-restore"

# Build imagem (target CORRETO)
cd /home/alaxricard/Documentos/Projetos/Aptabase
docker build --target final -t alaxricard/aptabase:2.9.2 .

# SSH no servidor (USER root, chave id_ed25519)
ssh -i /home/alaxricard/.ssh/id_ed25519 root@srv01br
```

### 20.4 Fontes de verdade (ordem de precedência)

1. **Esta documentação** (`DOCUMENTACAO_COMPLETA.md`)
2. `CHANGELOG.md` (histórico de decisões)
3. `AGENTS.md` / `CLAUDE.md` (regras para IAs)
4. `src/Features/Ingestion/EventsController.cs` (contrato de ingestão)
5. `etc/clickhouse/queries/*.liquid` (lógica de métricas)
6. `src/webapp/features/apps/app-categories.ts` (classificação de properties)

> ⚠️ **Nenhum chat tem acesso a conversas anteriores.** Esta documentação é a fonte normativa. Se uma IA precisar de uma decisão passada, procure aqui ou no CHANGELOG antes de perguntar ao usuário.

---

## 21. Troubleshooting (Problemas Já Resolvidos)

### 21.1 502 Bad Gateway / container reiniciando (RESOLVIDO v2.9.0)

**Sintoma**: `docker ps` mostrava `Restarting (0)`, logs vazios, Cloudflare 502.

**Causa**: Imagem buildada com `--target server` → sem ENTRYPOINT → `CMD ["/bin/bash"]` → saía imediatamente.

**Correção**: `docker build --target final` (ENTRYPOINT `dotnet Aptabase.dll`).

### 21.2 ClickHouse Syntax error `<clickhouse>` (RESOLVIDO v2.8.9)

**Sintoma**: `Code: 62. Syntax error: failed at position 1 ('<')`.

**Causa**: `Directory.GetFiles()` lia `disable_system_logs.xml` e tentava executar como SQL.

**Correção**: Filtrar `*.sql` no `ClickHouseMigrationRunner.cs`. O XML continua aplicado pelo Docker Compose em `config.d/`.

### 21.3 "Novos Usuários" fabricado (RESOLVIDO v2.8.7)

**Sintoma**: Card mostrava `Math.round(users * 0.4)`.

**Correção**: Removido do card e do gráfico.

### 21.4 Card "Dispositivos" enganoso (RESOLVIDO v2.8.7)

**Sintoma**: Mostrava `uniqExact(session_id)` sob rótulo "Dispositivos".

**Correção**: `top_devices__v2.liquid` com 3 colunas (Devices/Sessões/Eventos) e cascata de identidade.

### 21.5 Off-by-one em Usuários Diários (RESOLVIDO v2.8.7)

**Sintoma**: Intervalo de N dias dividia por N-1.

**Correção**: `date_diff('day', min(min), max(max)) + 1`.

---

## 22. Arquitetura v3.0.0 — Banda Real, Visão Global Unificada e Análise Mobile vs Web

A versão **v3.0.0** consolida o novo console no padrão visual **Appwrite** mantendo 100% de compatibilidade com os SDKs móveis/TV já em produção (`Play Max`, `Max Vision`, `YouTivi`, `IBO One`, `IBO Player Pro`) e ampliando a observabilidade para websites e APIs.

### 22.1 Medição Real de Banda na API (`BandwidthMiddleware` + `app_bandwidth_hourly`)

- **Coleta no Backend C# (`src/Features/Stats/BandwidthTracker.cs`)**:
  - `BandwidthMiddleware` (registrado no `Program.cs` antes de `UseRateLimiter`) intercepta `/api/v0/*` (resolvendo o `app_id` via `CachedApplication` preenchido pelo `ResolveAppKeyAttribute`) e `/api/_stats/*` (via query `appId`).
  - Mede bytes reais de **Entrada (`Inbound`)** (`ContentLength` + headers) e **Saída (`Outbound`)** via `CountingStream` pass-through sem buffering extra em memória.
  - Acumula por `(app_id, bucket_hour)` em `ConcurrentDictionary` usando `Interlocked` (impacto próximo de zero na latência da API).
- **Persistência em Lote (`BandwidthFlushService`)**:
  - `BackgroundService` descarrega a cada 30s (e no graceful shutdown) via `INSERT ... ON CONFLICT (app_id, bucket_hour) DO UPDATE` para a tabela PostgreSQL `app_bandwidth_hourly` (criada pela migration [`0021_AddAppBandwidthHourly.cs`](src/Data/Migrations/0021_AddAppBandwidthHourly.cs)).
- **Consulta Autorizada (`GET /api/_stats/bandwidth`)**:
  - Implementada em [`BandwidthController.cs`](src/Features/Stats/BandwidthController.cs) filtrando estritamente pelos aplicativos do usuário (`owner_id = @userId OR EXISTS (SELECT 1 FROM app_shares ...)`), devolvendo `totalInboundBytes`, `totalOutboundBytes`, `totalRequests`, série horária e `topApps`.

### 22.2 Visão Global Unificada (`/` — `Todos os Aplicativos`)

- `useCurrentApp()` em `src/webapp/features/apps/AppsProvider.tsx` retorna `undefined` quando não há `:id` na URL (`/`), eliminando o redirecionamento implícito para o primeiro app da lista.
- `AppSelector.tsx` exibe **"Todos os Aplicativos"** na rota `/` e posiciona **`+ Adicionar app`** no rodapé do dropdown (abrindo modal `Dialog` que cria e navega para `/${created.id}/`).
- `AnalyticsPage.tsx` agrega em paralelo métricas de todos os aplicativos ativos e exibe **Banda Total (API)**, **Requisições / Eventos**, **Usuários diários**, **Sessões**, **Sessões ao vivo**, gráfico alternável (**Banda** vs **Atividade**), **Principais consumidores (Banda)** e **Top países (Global)**.

### 22.3 Análise Adaptativa (APK/Mobile vs Web/Sites) e Script Tag

- `AppAnalyticsPanels.tsx` usa `getAppCategory(app)` para adaptar a aba **Análise (`/:id/analytics`)**:
  - **Perfil APK / Mobile (`android`)**: `Usuários ativos`, `Sessões`, `Instalações & Versões do APK`, `Eventos & Telas do App`, `Consumo de Banda na API`, `Tecnologia`, `Localizações` + widgets de streaming (`SportsWidget`, `VodMediaWidget`) quando `hasStreamingTelemetry` for verdadeiro.
  - **Perfil Web / Sites (`web`)**: `Visitantes únicos`, `Visitas`, `Pageviews / Eventos`, `Fontes de tráfego (Canais / Origens)`, `Páginas & Eventos Web`, `Consumo de Banda na API`, `Tecnologia` e `Localizações`.
- `WebInstallGuide.tsx` gera a `<script>` tag autohospedada enviando `page_view`, `page_exit` (`keepalive: true` + `App-Key`), `Referrer`, `Página`, `Hostname`, `Título`, `Resolução`, parâmetros UTM e `window.aptabaseTrack(nome, props)`.
- Todos os 18 ícones de frameworks em `frameworks.ts` agora são servidos localmente a partir de `src/webapp/public/tools/*.svg`.
- **Tooltip Interativo e Auto-Refresh (`v3.0.2`)**:
  - O gráfico SVG `ActivityChart` (`AnalyticsPage.tsx`) possui tooltip interativo no hover mostrando horário, **Entrada**, **Saída**, **Total** e requisições no modo Banda (ou **Eventos** e **Sessões** no modo Atividade).
  - Atualização automática via TanStack Query (`refetchIntervalInBackground: false`): **30s** no `Início` (`/`) e `Análise` (`/:id/analytics`), **15s** em `Atividade` (`/:id/activity`) e **60s** em `Monitores` (`/:id/monitors`).
  - `Atividade` (`ActivityPage.tsx` + `StatsController.cs` + `live_sessions__v1.liquid`) exibe usuário completo (e-mail/username ou `session.id`), dispositivo, região/país, IPv4/IPv6 em todos os apps e DNS conectada nos apps de streaming; `MonitorBackgroundService.CheckHttpAsync` aceita `2xx`/`3xx`/`401`/`403` como online.

- **Correção em `Fontes de tráfego` (`v3.0.3`)**:
  - `AppAnalyticsPanels.tsx` passou a ler `name`/`Name` e `value`/`Value` retornados por `/api/_stats/traffic-sources`, corrigindo o fallback `0` na exibição de `Direto` e demais canais/origens em aplicativos Web.

- **Nome do usuário em `Visualização ao Vivo` (`v3.0.4`)**:
  - `StatsController.ExtractSessionMetadata` preenche `UserName` tanto em `LiveRecentSession` quanto em `SessionTimeline` (`/api/_stats/live-session-details`), e `SessionHeaderCard.tsx` / `LiveSessionDetailsPage.tsx` exibem `userName` com fallback para `sessionId`.

---

---

## 23. Migração Paralela `v3.1.0` — Backend Rust (`Axum`) + Frontend Vue 3 (`Bun`)

A partir da **v3.1.0**, a nova arquitetura roda em pastas paralelas mantendo `src/` intacto até o cutover em produção:

- **`backend_rust/` (`3.911` linhas em 8 arquivos `.rs`)**:
  - `src/main.rs`: Axum Router completo (`/api/v0/*`, `/api/_auth/*`, `/api/_apps/*`, `/api/_stats/*`, `/api/_flags/*`, `/api/monitors/*`, `/api/alerts/*`, `/api/apps/*/export/s3*`, `/uploads/*`, `/health`, SPA fallback), compressão gzip, shutdown gracioso (`SIGTERM`/`SIGINT`) e 4 workers assíncronos em background (`events`, `error_events`, `app_bandwidth_hourly`, `monitors`).
  - `src/config.rs`: Parsing compatível com connection strings `.NET` (`Server=...;Port=...`) e URIs PostgreSQL/ClickHouse padrão; zero credenciais hardcoded; fallback seguro de `AUTH_SECRET` em memória.
  - `src/auth.rs`: PBKDF2-HMAC-SHA256 (`100.000` iterações) 100% compatível com hashes existentes no PostgreSQL + cookies `HttpOnly` assinados com HMAC-SHA256 + distinção explícita entre `401` e erro de banco (`500`).
  - `src/state.rs` & `src/ingestion.rs`: Leitura `mmap` de `GeoLite2-City.mmdb` (IPv4 e IPv6), headers Cloudflare (`CF-IPCountry`, `CF-IPCity`), `coordinates.json` e caches limitados (`Moka`).
  - `src/stats.rs`: Todas as queries ClickHouse via HTTP (`FORMAT JSON`), incluindo `/api/_stats/activity-sessions` com paginação real (`LIMIT`/`OFFSET`, sem limite de 2h/12 linhas) e `/api/_stats/top-props` completo.
  - `src/apps.rs` & `src/features.rs`: Apps (com coluna opcional `category`), compartilhamentos, convites, blobs `/uploads/*`, Feature Flags, Alertas globais/por app, Monitores e Exportação CSV + RustFS/S3.
- **`frontend_vue/` (`4.110` linhas em 28 arquivos `.vue`/`.ts`/`.css`, compilado com `Bun`)**:
  - Paridade visual e funcional 1:1 com o tema Appwrite dark/light: `HomeView` (`Todos os Aplicativos`), `DashboardView` (`Painel` com `sports-classifier.ts` e consolidação de séries sem episódios), `AnalyticsView`, `ActivityView` (paginação + Linha do Tempo), `LiveView` + `WorldMap.vue` (projeção Robinson SVG) + `LiveSessionDetailsView`, `SessionsView`, `FunnelsView`, `ErrorsView`, `ExportView` (RustFS/S3 + CSV), `InstructionsView` (Web `<script>` + 18 frameworks), `UsageView`, `MonitorsView` e `SettingsView` (7 abas).
- **`Dockerfile.rust-vue`**: Build multi-stage com `oven/bun:alpine` + `rust:alpine` → `alpine:3.21` (container único na porta `8080`, mesmo `docker-compose.yml` e subdomínio único `telemetry.ricardtech.top`).

---

## Apêndice — Métricas Reais de Código

Medidas em 08/12/2026 para a **v3.1.0** (excluindo `node_modules`, `target`, `dist`, `bin`, `obj`, `.git`):

### Stack Única Oficial (`backend_rust/` + `frontend_vue/`)

| Extensão | Arquivos | Linhas |
|---|---:|---:|
| `.rs` (Backend Rust Axum + Testes) | 8 | 4.048 |
| `.vue` (Páginas e Componentes Vue 3) | 19 | 4.513 |
| `.ts` (Router, Pinia, Classificadores, API) | 11 | 544 |
| `.css` (Tema Appwrite Tailwind) | 1 | 73 |
| **Total (Rust + Vue 3)** | **39** | **9.178** |

*(O histórico completo da stack anterior `.NET + React + .liquid` permanece preservado nas tags Git `v3.0.5` e `v3.1.0`.)*

---

## 22. Atualização v3.1.6 — PWA Instalável & Identidade Visual (21/12/2026)

### 22.1 Causa Raiz
O frontend Vue 3 (`frontend_vue/`) não possuía `manifest.webmanifest`, ícones PNG nas dimensões exigidas pelo Chromium (`192x192` e `512x512`), `apple-touch-icon.png` (`180x180`) nem Service Worker (`sw.js`) registrado, impedindo o navegador de exibir o botão nativo de instalação (omnibox / menu "Instalar aplicativo") e a logo oficial no prompt.

### 22.2 Arquivos Criados e Alterados
- `frontend_vue/public/icon-192.png`, `frontend_vue/public/icon-512.png`, `frontend_vue/public/apple-touch-icon.png`: Gerados via `rsvg-convert` a partir de `frontend_vue/public/favicon.svg`.
- `frontend_vue/public/manifest.webmanifest`: Manifest PWA com `id: "/"`, `start_url: "/"`, `scope: "/"`, `display: "standalone"`, `theme_color: "#06080d"` e ícones `192x192` e `512x512` (`any` e `maskable` separados).
- `frontend_vue/public/sw.js`: Service Worker com precache dos assets estáticos PWA (`install`), limpeza de caches obsoletos (`activate`) e tratamento seguro de requisições `GET` sem interceptar `/api/`.
- `frontend_vue/index.html`: Inclusão de `<link rel="manifest" href="/manifest.webmanifest">`, `<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">`, `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">` e meta tags `theme-color`, `mobile-web-app-capable` e `apple-mobile-web-app-*`.
- `frontend_vue/src/main.ts`: Registro automático de `/sw.js` no evento `load`.
- **Métricas de Código (`v3.1.6`)**: **10.243 linhas** de código em **55 arquivos-fonte** (`19` `.vue` · `12` `.ts` · `8` `.sql` · `8` `.rs` · `3` `.cs`).

---

## 23. Atualização v3.1.7 — Botão "Limpar Erros" & Exclusão Direta no ClickHouse (22/12/2026)

### 23.1 Causa Raiz e Arquitetura ClickHouse
- A tela **Erros e Falhas** (`ErrorsView.vue`) não possuía ação na interface para limpar erros acumulados de uma aplicação, exigindo acesso manual ao ClickHouse (`aptabase_events.error_events`).
- Esclarecimento estrutural do schema `aptabase_events`:
  - `error_events`: Tabela de destino exclusiva para erros e falhas ingeridos via SDK.
  - `events`: Tabela principal de eventos de telemetria normais (ex.: inicialização, navegação, ações).
  - `sessions_live_v1` e `monthly_usage_v1`: **Views** do ClickHouse que agregam dados diretamente de `events` (nenhum serviço grava diretamente nessas Views).

### 23.2 Arquivos Alterados e Comportamento Técnico
- `backend_rust/src/state.rs`: Adicionado método `pub async fn ch_exec(&self, sql: &str) -> Result<(), String>` para executar comandos DDL/DML no ClickHouse via `reqwest` com Basic Auth e validação de status HTTP.
- `backend_rust/src/stats.rs`: Adicionado handler `pub async fn clear_app_errors(State(state), user: AuthUser, Path(app_id))` que valida permissão com `check_app_access`, escapa `app_id` com `escape_ch_string` e executa `ALTER TABLE error_events DELETE WHERE app_id = '{aid}' SETTINGS mutations_sync = 1` para garantir exclusão síncrona antes da resposta `200 OK` (`{ "success": true }`).
- `backend_rust/src/main.rs`: Rota `/api/v0/apps/:appId/errors` atualizada para aceitar `.get(stats::get_app_errors).delete(stats::clear_app_errors)`.
- `frontend_vue/src/views/ErrorsView.vue`: Adicionado ícone `Trash2` (`lucide-vue-next`), estado reativo `clearing`, função `clearAllErrors()` com diálogo `window.confirm` executando `DELETE /api/v0/apps/${appId}/errors` seguido de `load()`, e botão **Limpar Erros** no cabeçalho (desabilitado durante carregamento/limpeza ou quando não há erros listados).
- **Métricas de Código (`v3.1.7`)**: **10.240 linhas** de código em **57 arquivos-fonte** (`19` `.vue` · `12` `.ts` · `10` `.cs` · `8` `.rs` · `8` `.sql`).

---

**Fim da documentação oficial.**

> 📌 **Para IAs**: Se você chegou até aqui, agora tem o contexto completo. Não perca tempo refazendo descobertas já documentadas nas seções 20.2 (armadilhas) e 21 (troubleshooting). Retome o trabalho a partir da [Seção 19.2](#192-próximos-passos-quando-o-usuário-aprovar).

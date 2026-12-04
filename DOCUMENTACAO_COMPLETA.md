# 📘 Documentação Oficial Completa — Aptabase (Ecossistema Ricard Tech)

> **Versão Documentada**: **`v2.8.7`** (Frontend SPA + Backend ASP.NET Core .NET 10)  
> **Imagem Docker Oficial**: `alaxricard/aptabase:2.8.7` (`alaxricard/aptabase:latest`)  
> **Repositórios (Triplo-Push)**: GitHub (`ricardtech/aptabase`) · GitLab (`ricard-tech/aptabase`) · Forgejo (`RicardTech/Aptabase`)  
> **Última Atualização**: 04/12/2026  
> **Público-Alvo**: Fundador/Operador, Engenheiros de Software e **qualquer Assistente de IA** (ChatGPT, Claude, OpenCode, Gemini, Cursor, Windsurf, etc.) que assuma a manutenção ou evolução deste projeto em uma nova sessão sem acesso ao histórico de conversas anteriores.

---

## 1. Visão Geral e Não-Técnica (Negócio, Produto e Operação)

### 1.1 O que é o Aptabase (Ricard Tech Edition)?
O **Aptabase** é a plataforma central de **Telemetria, Analytics em Tempo Real, Rastreamento de Erros e Inteligência de Uso** da Ricard Tech, rodando em infraestrutura própria (*Self-Hosted* no servidor **SRV01BR**, no Brasil, acessível via `https://telemetry.ricardtech.top`).

Diferente de ferramentas genéricas de marketing focadas apenas em pageviews de sites (como Google Analytics ou Plausible), o Aptabase foi projetado para **aplicativos reais** (Android/Smart TV, Mobile, Desktop, Web Apps Vue/React e APIs) e **customizado pela Ricard Tech** para atender às necessidades específicas do ecossistema:
- **Streaming & Smart TV (`Play Max`, `IBO Player Pro`, `IBO One`)**:
  - Detecta automaticamente quais aplicativos são de streaming e exibe cards especializados de **Top Filmes, Séries & TV** (com consolidação inteligente de episódios sob o nome da série principal) e **Top Campeonatos & Jogos ao Vivo** (separando campeonatos, partidas ao vivo, vôlei/Superliga e canais esportivos sem duplicidade).
- **Sistemas Web, Gateways & Infraestrutura (`Pay Hub`, `Omni Gestor`, `CDN Proxy`, `Loja de Aplicativos`, `Ricard Hub`)**:
  - Exibe um painel limpo focado em sessões, usuários ativos, eventos de negócio, sistemas operacionais (incluindo distros Linux brasileiras como **BigLinux**, além de Windows, macOS, Android e Android TV), navegadores, provedores (ISP/ASN), mapa geográfico em tempo real e funis de conversão.
- **Privacidade em Primeiro Lugar (LGPD / GDPR)**:
  - Não armazena cookies invasivos nem dados pessoais rastreáveis de longo prazo para contagem de sessões: utiliza um **hash diário rotativo por aplicativo** (`DailyUserHasher`) com *salt* renovado por data UTC, descartando salts antigos automaticamente.
- **Monitoramento Proativo de Erros & Alertas**:
  - Captura exceções tratadas e não tratadas (`/api/v0/error`) e envia alertas críticos ou resumos diários diretamente para **WhatsApp (WhatsGo)** e **Telegram**.
- **Exportação e Backup Analítico**:
  - Exportação sob demanda (CSV/JSON/Parquet) e sincronização automatizada para storage compatível com **S3 / RustFS**.

### 1.2 Perfis de Usuários e Papéis no Sistema
1. **Proprietário do Aplicativo (`Owner`)**:
   - Cria aplicativos (`/api/_apps`), gera chaves `App-Key`, faz upload de ícones, transfere propriedade, configura alertas (WhatsGo/Telegram), configura exportação S3/RustFS e gerencia Feature Flags.
2. **Usuário Convidado (`Shared User` via `app_shares`)**:
   - Recebe acesso de leitura compartilhado a um ou mais aplicativos (ou solicita acesso via `app_requests`) para acompanhar métricas, sessões ao vivo, funis e erros.
3. **Aplicativos Clientes / SDKs (`App-Key` Header)**:
   - Consomem os endpoints públicos de ingestão (`/api/v0/event`, `/api/v0/events`, `/api/v0/error`, `/api/v0/feature-flags`) usando apenas a chave do aplicativo (`App-Key`), sem exigir login de usuário.

### 1.3 Fluxo Operacional Completo (Ponta a Ponta)
```mermaid
flowchart TD
    A[Apps Clientes: Play Max, Pay Hub, Omni Gestor, CDN Proxy] -->|POST /api/v0/event ou /events| B[ResolveAppKeyAttribute]
    B -->|Chave ausente/desconhecida/bloqueada| C[Rejeição rápida em cache HTTP 200 + RejectionStats]
    B -->|Chave válida| D[EventsController: Filtro Bots + Enriquecimento SO/Browser/GeoIP/ISP]
    D --> E[InMemoryEventBuffer]
    E -->|Flush periódico| F[DailyUserHasher: Hash anônimo diário com SemaphoreSlim]
    F --> G[(ClickHouse: tabela events)]
    A -->|POST /api/v0/error| H[ResolveErrorAppKeyAttribute -> ErrorsController]
    H --> I[PiiSanitizer + InMemoryErrorBuffer]
    I --> J[(ClickHouse: tabela error_events)]
    J --> K[AlertBackgroundService]
    K -->|Erro crítico / Resumo diário| L[WhatsGo WhatsApp & Telegram Bot]
    M[Operador no Navegador / PWA] -->|GET /api/_stats/*| N[StatsController + IMemoryCache 20s]
    N --> G
    N -->|JSON consolidado| O[Frontend React + TanStack Query Unificado]
    O --> P{App de Streaming?}
    P -->|Sim - Play Max / mídia| Q[Exibe SportsWidget + VodMediaWidget]
    P -->|Não - Sites / SaaS| R[Painel padrão limpo sem cards de mídia]
```

---

## 2. Arquitetura Técnica Detalhada

### 2.1 Stack Tecnológica e Ferramental
| Camada | Tecnologias e Bibliotecas | Versão / Detalhes |
| :--- | :--- | :--- |
| **Backend API & Workers** | C# / .NET 10 (`net10.0`), ASP.NET Core MVC/Minimal, Dapper, FluentMigrator, Scriban (templates Liquid), MaxMind GeoIP2, AWSSDK.S3 | `src/Aptabase.csproj` |
| **Banco Relacional (Metadados)** | PostgreSQL 18 (`Npgsql`, DataProtection Keys em XML no banco, cache tabular, usuários, apps, alertas, S3) | `postgres:18-alpine` |
| **Banco Analítico (Eventos/Erros)** | ClickHouse (`ClickHouse.Client`) com suporte alternativo opcional a Tinybird | `clickhouse/clickhouse-server:23.8.16.16-alpine` |
| **Frontend Web / PWA** | React 18.2, TypeScript 5.2, Vite 8.3 (`@vitejs/plugin-react-swc` + Rolldown em Rust), TailwindCSS 3.4, Radix UI, Jotai, TanStack Query v5, React Router v6, Chart.js 4.4, `@tabler/icons-react`, `lucide-react` | `src/package.json` |
| **Runtime & Package Manager JS** | **Bun** (`oven/bun:1.4.2-alpine` no Docker, `1.4.x` local) | Build em ~2–12s (`tsc && vite build`) |
| **Qualidade & Testes** | **Biome** (`@biomejs/biome@2.5.15`), **Vitest** (`^3.0.0`), **Playwright** (`@playwright/test@^1.64.0`), **xUnit + Moq** (`.NET`) | `biome.json`, `playwright.config.ts`, `tests/` |
| **Containerização** | Docker Multi-stage (`server` .NET SDK 10 -> `webapp` Bun 1.4.2 -> `final` ASP.NET 10 Runtime com `TZ=America/Sao_Paulo`) | `Dockerfile`, `docker-compose.yml` |

### 2.2 Estrutura Completa de Pastas — Raiz e Backend (`src/`)
```text
Aptabase/
├── biome.json                              # Configuração do linter e formatador Biome (em Rust)
├── CHANGELOG.md                            # Histórico Keep a Changelog em PT-BR + Métricas de Código
├── CLAUDE.md                               # Guia técnico base herdado
├── CONTRIBUTING.md                         # Diretrizes de contribuição
├── Dockerfile                              # Build multi-stage (.NET 10 SDK + Bun + ASP.NET 10)
├── docker-compose.yml                      # Stack self-hosted (postgres + clickhouse + aptabase:2.8.7)
├── DOCUMENTACAO_COMPLETA.md                # Esta documentação oficial completa
├── Makefile                                # Atalho `make dev` (backend + frontend paralelos)
├── README.md                               # Documentação de entrada e Docker Compose rápido
├── docs/
│   ├── DOCUMENTACAO_COMPLETA.md            # Cópia versionada desta documentação
│   └── error-api-openapi.yaml              # Especificação OpenAPI da API de Error Reporting
├── etc/
│   ├── clickhouse/
│   │   ├── 0001-events.sql ... 0006-add_severity_kind_to_errors.sql  # DDL ClickHouse
│   │   └── queries/*.liquid                # 20 templates Liquid executados via Scriban no ClickHouse
│   ├── geoip/
│   │   ├── GeoLite2-ASN.mmdb               # Base offline de ASN/Provedor (ISP)
│   │   ├── GeoLite2-City.mmdb              # Base offline de Cidades/Coordenadas
│   │   ├── GeoLite2-Country.mmdb           # Base offline de Países
│   │   ├── coordinates.json                # Fallback de coordenadas geográficas
│   │   └── iso3166-2.json                  # Códigos regionais ISO 3166-2
│   └── tinybird/                           # Datasources, pipes e materializations para modo Tinybird
├── src/
│   ├── Aptabase.csproj                     # Projeto .NET 10 (ASP.NET Core + Web SPA em wwwroot)
│   ├── Program.cs                          # Bootstrap: DI, Auth, Rate Limiter, Compression, Migrations, SPA Fallback
│   ├── Data/
│   │   ├── DbContext.cs                    # Wrapper NpgsqlDataSource + Dapper
│   │   ├── NanoId.cs                       # Gerador de IDs curtos
│   │   ├── PostgreSqlXmlRepository.cs      # Persistência de chaves DataProtection no Postgres
│   │   ├── ClickHouseMigrationRunner.cs    # Executor idempotente de scripts SQL em etc/clickhouse/
│   │   └── Migrations/                     # 18 migrations FluentMigrator (0001 até 0018)
│   └── Features/
│       ├── EnvSettings.cs                  # Carregamento e validação de variáveis de ambiente
│       ├── VersionController.cs            # GET /api/version
│       ├── Apps/                           # AppsController.cs, AppQueries.cs
│       ├── Authentication/                 # AuthController, AuthService, AuthTokenManager, OAuth, IsAuthenticated
│       ├── Billing/                        # BillingController, BillingQueries, LemonSqueezyWebhook, CronJobs
│       ├── Blob/                           # DatabaseBlobService, UploadsController (/uploads/*)
│       ├── Cache/                          # CacheService (cache persistido na tabela `cache` do Postgres)
│       ├── ErrorReporting/                 # ErrorsController, ResolveErrorAppKeyAttribute, PiiSanitizer, Buffer
│       ├── Export/                         # ExportController, S3ExportController, S3EventExporter, StreamingFileResult
│       ├── FeatureFlags/                   # FeatureFlagsController, FeatureFlagStateController
│       ├── GeoIP/                          # DatabaseGeoClient, CloudGeoClient, GeoIPExtensions
│       ├── Ingestion/                      # EventsController, ResolveAppKeyAttribute, IngestionCache, RejectionStats, UserAgentParser, Buffer
│       ├── Notification/                   # AlertsController, AlertBackgroundService, Email/SMTP/SES/MailCatcher
│       ├── Privacy/                        # DailyUserHasher, PrivacyQueries, PurgeDailySaltsCronJob
│       └── Stats/                          # StatsController, StatsQueries, HasReadAccessToAppFilter, ClickHouseQueryClient, ClickHouseSql
└── tests/
    ├── UnitTests/                          # Testes unitários xUnit + Moq (Aptabase.UnitTests.csproj)
    └── IntegrationTests/                   # Testes de integração (AppAccessTests, IngestionTests, etc.)
```

### 2.3 Estrutura Completa de Pastas — Frontend (`src/webapp/`)
```text
src/
├── package.json                            # Dependências e scripts (`build`, `dev`, `test`, `test:e2e`, `lint`, `format`)
├── vite.config.ts                          # Vite 8 + SWC + manualChunks (`react`, `chartjs`) + proxy dev
├── playwright.config.ts                    # Configuração E2E Playwright (`./e2e`, Chromium)
├── e2e/health.spec.ts                      # Teste E2E base de saúde e navegação
└── webapp/
    ├── main.tsx / router.tsx               # Entrypoint React + React Router com lazy routes
    ├── version.ts                          # `APP_VERSION = "v2.8.7"`, `COPYRIGHT_LABEL`
    ├── analytics.ts                        # Auto-instrumentação interna do próprio painel
    ├── atoms/                              # Estado Jotai: `date-atoms.ts`, `location-atoms.ts`, `widgets-atoms.ts`
    ├── components/                         # UI reutilizável (Radix UI, Chart, LazyLoad, PwaPrompt, UpdateNotifier, etc.)
    ├── fns/
    │   ├── api.ts                          # Cliente fetch com sanitização de `undefined`/`null` em `URLSearchParams`
    │   ├── format-date.ts                  # Formatação de datas PT-BR
    │   └── format-number.ts                # Formatação numérica compacta/PT-BR
    ├── hooks/                              # `use-delay.ts`, `use-localstorage.ts`
    ├── layout/
    │   ├── AuthenticationLayout.tsx        # Shell das telas de Login/Registro
    │   └── ConsoleLayout.tsx               # Shell principal + sidebar + preload em idle (`DashboardPage` + `chart.js`)
    ├── public/                             # `manifest.json`, `sw.js`, `version.json`, favicons, ícones PWA
    └── features/
        ├── analytics/
        │   ├── useAnalyticsQueries.ts      # Hooks compartilhados TanStack Query (elimina queries duplicadas)
        │   ├── DashboardPage.tsx           # Painel principal + detecção estrita de apps de streaming
        │   ├── HomePage.tsx                # Visão geral de aplicativos e solicitações
        │   ├── LiveViewPage.tsx / LiveSessionDetailsPage.tsx
        │   ├── UserSessionsPage.tsx        # Sessões históricas + filtros
        │   ├── FunnelsPage.tsx             # Construtor e gráficos de funis
        │   ├── ErrorsPage.tsx              # Lista, filtros e modal de stacktrace de erros
        │   └── dashboard/                  # Widgets: SportsWidget, VodMediaWidget, sports-classifier.ts, RealtimeGaugeCard, EventWidget, OSWidget, DeviceWidget, CountryWidget, VersionWidget, TopNDataContainer, TopEventProps, icons/os/*
        ├── apps/                           # AppsProvider, AppSelector, SettingsPage, AlertSettings, InstructionsPage, customInstructions.ts
        ├── auth/                           # AuthProvider, LoginPage, RegisterPage, ChangePasswordModal
        ├── billing/                        # BillingPage, CurrentUsage, MonthlyUsageChart
        ├── export/                         # ExportPage, RustFSExportSection, YearlyGrid
        ├── geo/                            # Bandeiras e nomes de países traduzidos (PT-BR)
        ├── navigation/                     # NavMenu (preserva filtros), MobileSidebar, UserMenu
        └── support/ & theme/               # Suporte e Dark/Light mode
```

---

## 3. Catálogo Completo de Rotas da API (Backend)

### 3.1 Ingestão Pública para SDKs (`/api/v0/...`)
| Método | Rota | Finalidade | Filtro / Segurança |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v0/event` | Ingestão de evento único | `[ResolveAppKey]` (cache single-flight; rejeita antes do parse retornando `200`) + RateLimit `EventIngestion` |
| `POST` | `/api/v0/events` | Ingestão em lote (até 25 eventos por request) | `[ResolveAppKey]` + RateLimit `EventIngestion` |
| `OPTIONS` | `/api/v0/event` e `/api/v0/events` | Preflight CORS (`AllowAny`) | Pública |
| `POST` | `/api/v0/error` | Ingestão de erro/exceção (OpenAPI em `docs/error-api-openapi.yaml`) | `[ResolveErrorAppKey]` (400/401 antes do parse) + `PiiSanitizer` + RateLimit `ErrorIngestion` |
| `GET` | `/api/v0/feature-flags` | Lista todas as feature flags ativas do app | `[ResolveAppKey]` / `App-Key` |
| `GET` | `/api/v0/feature-flags/{featureFlagKey}` | Consulta estado de uma flag específica | `[ResolveAppKey]` / `App-Key` |

### 3.2 Autenticação, Conta e Saúde
| Método | Rota | Finalidade | Autenticação |
| :--- | :--- | :--- | :--- |
| `GET` | `/healthz` | Healthcheck da aplicação ASP.NET Core | Pública |
| `GET` | `/api/version` | Versão em execução no backend | Pública |
| `POST` | `/api/_auth/login` e `/api/_auth/signin` | Login com e-mail/senha (cookie HttpOnly criptografado via DataProtection) | Pública |
| `POST` | `/api/_auth/register` | Cadastro de nova conta | Pública |
| `GET` | `/api/_auth/github` e `/api/_auth/google` | Fluxo OAuth2 (se credenciais configuradas) | Pública |
| `GET` | `/api/_auth/providers` | Lista provedores OAuth habilitados | Pública |
| `GET` | `/api/_auth/continue` | Finalização de callback OAuth | Pública |
| `GET` | `/api/_auth/me` | Dados do usuário autenticado | `[IsAuthenticated]` |
| `POST` | `/api/_auth/password/change` | Alteração de senha do usuário logado | `[IsAuthenticated]` |
| `POST` | `/api/_auth/account/delete` | Exclusão de conta | `[IsAuthenticated]` |
| `POST` | `/api/_auth/signout` | Logout / remoção do cookie de sessão | `[IsAuthenticated]` |

### 3.3 Aplicativos, Compartilhamento e Solicitações (`/api/_apps...`)
| Método | Rota | Finalidade |
| :--- | :--- | :--- |
| `GET` / `POST` | `/api/_apps` | Lista apps próprios/compartilhados ou cria novo app (gera `App-Key` e `Salt`) |
| `GET` / `PUT` / `DELETE` | `/api/_apps/{appId}` | Consulta, atualiza nome/ícone ou soft-delete (`deleted_at`) de um app |
| `GET` | `/api/_apps/{appId}/shares` e `/shares/info` | Lista compartilhamentos e metadados de posse |
| `PUT` / `DELETE` | `/api/_apps/{appId}/shares/{email}` | Concede ou revoga acesso de leitura por e-mail |
| `GET` / `POST` / `DELETE` | `/api/_apps/{appId}/requests` | Lista, cria ou remove solicitações de acesso |
| `GET` | `/api/_app-requests` | Lista solicitações pendentes para aprovação do dono |
| `POST` | `/api/_apps/{appId}/requests/accept` e `/reject` | Aceita ou rejeita pedido de acesso |

### 3.4 Estatísticas e Analytics (`/api/_stats/*` — `[IsAuthenticated, HasReadAccessToApp]`)
> **Nota de Performance (`v2.8.5+`)**: Os endpoints marcados com ⚡ possuem **cache em memória (`IMemoryCache`) de 20 segundos** no `StatsController.cs` usando chave composta por `endpoint + appId + intervalo + granularidade + todos os filtros`.

| Método | Rota | Query ClickHouse | Cache Backend |
| :--- | :--- | :--- | :---: |
| `GET` | `/api/_stats/top-countries` | `top_n__v2` (`country_code`, `UniqueSessions`) | ⚡ 20s |
| `GET` | `/api/_stats/top-osversions` | `top_n__v2` (`os_version`, `UniqueSessions`) | ⚡ 20s |
| `GET` | `/api/_stats/top-devices` | `top_n__v2` (`device_model`, `UniqueSessions`) | ⚡ 20s |
| `GET` | `/api/_stats/top-devices-detailed` | `top_devices__v2` (Dispositivos / Sessões / Eventos por modelo) | ⚡ 20s |
| `GET` | `/api/_stats/top-operatingsystems` | `top_n__v2` (`os_name`, `UniqueSessions`) | ⚡ 20s |
| `GET` | `/api/_stats/top-regions` | `top_n__v2` (`region_name`, `UniqueSessions`) | ⚡ 20s |
| `GET` | `/api/_stats/top-events` | `top_n__v2` (`event_name`, `TotalEvents`) | ⚡ 20s |
| `GET` | `/api/_stats/top-appversions` | `top_n__v2` (`app_version`, `UniqueSessions`) | ⚡ 20s |
| `GET` | `/api/_stats/top-appbuildnumbers` | `top_n__v2` (`app_build_number`, `UniqueSessions`) | ⚡ 20s |
| `GET` | `/api/_stats/metrics` | `key_metrics__v2` (período atual + período anterior) | ⚡ 20s |
| `GET` | `/api/_stats/periodic` | `key_metrics_periodic__v2` (série temporal do gráfico principal) | Direto |
| `GET` | `/api/_stats/top-props` | `top_props__v2` (propriedades string/numéricas — base de VOD/Esportes) | ⚡ 20s |
| `GET` | `/api/_stats/live-geo` | `live_geo__v1` + enriquecimento Lat/Lng GeoIP | Direto |
| `GET` | `/api/_stats/live-sessions` | `live_sessions__v1` | Direto |
| `GET` | `/api/_stats/live-session-details` | `live_session_details__v1` | Direto |
| `GET` | `/api/_stats/historical-sessions` | `historical_sessions__v1` | Direto |

### 3.5 Erros, Alertas, Exportação, Feature Flags e Uploads
- **Error Reporting (Dashboard)**:
  - `GET /api/v0/apps/{appId}/errors`
  - `GET /api/v0/apps/{appId}/errors/types`
  - `GET /api/v0/apps/{appId}/errors/{errorId}`
- **Alertas (Customização Ricard Tech — `AlertsController.cs` + `GlobalAlertsController.cs`)**:
  - `GET / PUT /api/apps/{appId}/alerts` (configura WhatsGo URL/Instância/Token/Telefone e Telegram BotToken/ChatId + flags `NotifyCriticalErrors`, `NotifyDailySummary` e `UseGlobal`)
  - `POST /api/apps/{appId}/alerts/test-whatsgo` e `/test-telegram`
  - `GET / PUT /api/alerts/global` (configuração **única** que vale para todos os apps)
  - `POST /api/alerts/global/test-whatsgo` e `/test-telegram`
  - Resolução de precedência: `app_alert_settings.use_global = true` → herda a linha global; `false` → usa a configuração própria do app. O transporte comum fica em `AlertSender.cs`.
  - **Permissão**: como a linha global guarda tokens compartilhados, apenas o **proprietário da instância** (primeiro usuário cadastrado) pode ler/alterar `/api/alerts/global`; os demais recebem `403`.
- **Exportação & RustFS/S3 (`ExportController.cs` & `S3ExportController.cs`)**:
  - `GET /api/_export/usage` e `GET /api/_export/download`
  - `GET / PUT /api/apps/{appId}/export/s3`
  - `POST /api/apps/{appId}/export/s3/test` e `POST /api/apps/{appId}/export/s3/sync`
- **Feature Flags & Uploads & Billing**:
  - `GET /api/_flags/{appId}`, `POST /api/_flags`, `PUT /api/_flags/{flagId}`, `DELETE /api/_flags/{flagId}`
  - `GET /uploads/{**path}` (servindo blobs/ícones armazenados no Postgres)
  - `GET /api/_billing`, `/api/_billing/historical`, `POST /api/_billing/checkout`, `/portal`, `POST /webhook/lemonsqueezy`

### 3.6 Contratos de Payload (SDKs Clientes -> Backend)
#### Evento Único / Lote (`POST /api/v0/event` e `POST /api/v0/events`)
- **Header obrigatório**: `App-Key: A-SH-...` (ou `A-EU-...` / `A-US-...` / `A-DEV-...`)
- **Corpo JSON (`/api/v0/event` ou array de até 25 objetos em `/api/v0/events`)**:
```json
{
  "timestamp": "2026-12-04T01:00:00Z",
  "sessionId": "uuid-ou-identificador-sessao",
  "eventName": "Reproduzir Canal",
  "systemProps": {
    "isDebug": false,
    "locale": "pt-BR",
    "appVersion": "6.0.0",
    "appBuildNumber": "600",
    "sdkVersion": "aptabase-kotlin@0.0.8",
    "osName": "Android",
    "osVersion": "14",
    "deviceModel": "TCL Smart TV"
  },
  "props": {
    "install_id": "identificador-estavel-da-instalacao",
    "Canal": "Premiere Clubes",
    "IP do Cliente": "177.x.x.x",
    "Cidade": "São Paulo",
    "Estado": "SP",
    "País": "BR"
  }
}
```
- **Identidade do dispositivo (`install_id`)**: contrato recomendado para todos os SDKs. O servidor resolve a identidade em cascata `install_id` → `InstallId`/`installId` → `Código do Dispositivo` → `device_id` → `DeviceId`, grava o valor resolvido na coluna física `events.install_id` e usa essa coluna nas consultas (o fallback por `JSONExtractString` só é avaliado quando a coluna está vazia). Assim:
  - `install_id` deve ser estável entre aberturas do app (Android: Android ID com hash; Linux: `/etc/machine-id` com hash; backend: identificador da instalação/tenant).
  - `session_id` continua sendo por sessão e **não** serve para contar dispositivos.
  - Clientes antigos que não enviam `install_id` continuam funcionando pelo fallback (sem necessidade de migração imediata).
- **Respostas**:
  - `200 OK` (`{}`): evento aceito e enfileirado no `InMemoryEventBuffer`.
  - `200 OK` (JSON explicativo): chave ausente, desconhecida ou conta bloqueada — rejeitado antes do parse e contabilizado em `RejectionStats` (evita retry infinito em SDKs clientes).
  - `400 BadRequest`: mais de 25 eventos no lote ou payload inválido.

#### Reporte de Erro (`POST /api/v0/error`)
- **Header obrigatório**: `App-Key`
- **Campos principais**: `timestamp`, `sessionId`, `errorMessage`, `errorType`, `severity` (`fatal`, `erro`, `alerta`), `kind` (`tratado`, `nao_tratado`), `stackTrace`, `metadata` (JSON), `systemProps`.
- **Respostas**: `200`/`202` quando aceito; `400`/`401` quando chave ausente/inválida/bloqueada (`ResolveErrorAppKeyAttribute`).

#### Configuração de Alertas (`PUT /api/apps/{appId}/alerts`)
```json
{
  "appId": "app_id",
  "whatsGoUrl": "https://whatsgo.ricardtech.top",
  "whatsGoInstance": "instancia",
  "whatsGoToken": "token",
  "whatsGoPhone": "5511999999999",
  "whatsGoEnabled": true,
  "telegramBotToken": "123456:ABC...",
  "telegramChatId": "-100123456789",
  "telegramEnabled": true,
  "notifyCriticalErrors": true,
  "notifyDailySummary": true
}
```

---

## 4. Banco de Dados e Persistência (PostgreSQL + ClickHouse)

### 4.1 PostgreSQL — Migrations (`src/Data/Migrations/0001..0018`)
Executadas automaticamente no startup via **FluentMigrator** (`RunMigrations()` em `Program.cs`):

| Tabela | Origem (Migrations) | Finalidade |
| :--- | :--- | :--- |
| `apps` | `0001`, `0003`, `0007`, `0013` | Cadastro de aplicativos (`id`, `name`, `app_key`, `user_id`, `icon_path`, `has_events`, `error_quota_exhausted`, `deleted_at`) |
| `users` | `0001`, `0008`, `0009`, `0014` | Usuários do painel (`id`, `email`, `name`, `password_hash`, `lock_reason`, `trial_ends_at`, `created_at`) |
| `user_providers` | `0002` | Vínculos OAuth (GitHub / Google) por usuário |
| `blobs` | `0003` | Armazenamento binário de ícones de aplicativos no Postgres |
| `app_salts` | `0004` | Salts diários por app (`app_id`, `date`, `salt`) usados pelo `DailyUserHasher` (expurgados periodicamente pelo `PurgeDailySaltsCronJob`) |
| `app_shares` | `0005` | Compartilhamento de leitura entre usuários e aplicativos |
| `subscriptions` | `0006` | Assinaturas/planos LemonSqueezy (quando `IsBillingEnabled`) |
| `cache` | `0010` | Cache persistido em tabela (`CacheService`) |
| `feature_flags` | `0011` | Feature flags por aplicativo |
| `app_requests` | `0012` | Solicitações de acesso a aplicativos compartilhados |
| `data_protection_keys` | `0015` | Chaves XML do ASP.NET Core DataProtection (mantém sessões/cookies válidos entre reinícios de container) |
| `app_export_settings` | `0016`, `0018` | Configurações S3 / RustFS por app (`s3_endpoint`, `s3_bucket`, `s3_region`, `s3_access_key`, `s3_secret_key`, `enabled`, `last_exported_at`) |
| `app_alert_settings` | `0017`, `0019` | Configurações WhatsGo e Telegram por app (`whatsgo_*`, `telegram_*`, `notify_critical_errors`, `notify_daily_summary`, `use_global`) |
| `platform_alert_settings` | `0019` | Configuração **global** de alertas (linha singleton `id = 1`) herdada por todos os apps |

### 4.2 ClickHouse — Schemas (`etc/clickhouse/0001..0006`) e Queries (`etc/clickhouse/queries/`)
Executadas automaticamente no boot via `ClickHouseMigrationRunner.cs`:
- **`0001` & `0004` (`events`)**: Tabela analítica principal (`app_id`, `timestamp`, `session_id`, `event_name`, `os_name`, `os_version`, `device_model`, `locale`, `app_version`, `app_build_number`, `sdk_version`, `country_code`, `region_name`, `string_props`, `numeric_props`, `is_debug`).
- **`0008` (`install_id`)**: adiciona `events.install_id String DEFAULT ''`. A identidade é resolvida na borda (`EventsController.ExtractInstallId`) e gravada na coluna física, evitando `JSONExtractString(install_id)` sobre todas as linhas em consultas de alto volume. O default `''` mantém compatibilidade com linhas históricas e o runner reaplica a migration de forma idempotente em cada boot.
- **`0002` (`monthly_usage_v1_mv`)**: Materialized View de contagem mensal de eventos por app.
- **`0003` + `0007` (`sessions_live_v1`)**: Estrutura de sessões ao vivo na última hora. O `0007` recria a view **depois** do `0004` para expor `device_model` sem quebrar bancos que já rodaram o `0003` original.
- **`0005` & `0006` (`error_events`)**: Armazenamento de erros com `severity`, `kind`, `error_type`, `error_message`, `stack_trace` e metadados.

### 4.3 Inventário Completo de Templates Liquid (ClickHouse — `etc/clickhouse/queries/`)
Todas as consultas analíticas são carregadas e cacheadas em memória (`ConcurrentDictionary<string, Template>`) pelo `ClickHouseQueryClient.cs` usando **Scriban**, com escape automático de strings via `ClickHouseSql.Escape`:

| Arquivo `.liquid` | Endpoint / Serviço Consumidor | Função |
| :--- | :--- | :--- |
| `key_metrics__v2.liquid` | `GET /api/_stats/metrics` | Usuários únicos diários, sessões, eventos e duração média (atual e período anterior) |
| `key_metrics_periodic__v2.liquid` | `GET /api/_stats/periodic` | Série temporal agrupada por `Hour`, `Day` ou `Month` para o gráfico principal |
| `top_n__v2.liquid` | `GET /api/_stats/top-*` | Ranking por coluna dinâmica (`country_code`, `os_name`, `os_version`, `device_model`, `region_name`, `event_name`, `app_version`, `app_build_number`), com `UniqueSessions`, `UniqueUsers` ou `TotalEvents` |
| `top_devices__v2.liquid` | `GET /api/_stats/top-devices-detailed` | Por modelo normalizado: **Dispositivos** (`install_id` → `Código do Dispositivo` → `device_id` → `user_id`), **Sessões** (`session_id`) e **Eventos** (`count()`), em colunas separadas |
| `top_props__v2.liquid` | `GET /api/_stats/top-props` | Extrai `string_props` e `numeric_props` via `JSONExtractKeysAndValues` + `LEFT ARRAY JOIN`, agregando `count`, `median`, `min`, `max` e `sum` por chave/valor, com filtro normalizado de `device_model` e `LIMIT 5000` |
| `live_geo__v1.liquid` | `GET /api/_stats/live-geo` | Usuários ativos na última hora agrupados por `country_code` e `region_name` |
| `live_sessions__v1.liquid` | `GET /api/_stats/live-sessions` | Sessões ativas na última hora com `DeviceModel`, `OsName`, `OsVersion` |
| `live_session_details__v1.liquid` | `GET /api/_stats/live-session-details` | Linha do tempo detalhada de eventos de uma sessão |
| `historical_sessions__v1.liquid` | `GET /api/_stats/historical-sessions` | Listagem paginada de sessões históricas com filtros |
| `get_errors__v1.liquid` / `get_error_by_id__v1.liquid` | `ErrorsController` | Listagem, busca e detalhe de erro/stacktrace |
| `get_error_count__v1.liquid` / `get_error_types__v1.liquid` | `ErrorsController` | Contagem total de erros e tipos distintos para filtro |
| `billing_historical_usage__v1.liquid` / `billing_usage_per_app__v1.liquid` / `get_billing_usage__v1.liquid` / `monthly_usage__v1.liquid` | `BillingController` / `ExportController` | Consumo mensal e histórico de eventos por app/usuário |
| `*_v1.liquid` (legado) | Compatibilidade | Versões anteriores preservadas para referência |

---

## 5. Customizações Exclusivas da Ricard Tech (Detalhes Críticos)

Estas implementações diferenciam este fork do `aptabase/aptabase` oficial e **devem ser preservadas** em qualquer atualização ou refatoração futura:

### 5.1 Enriquecimento de Telemetria no Backend (`EventsController.cs`)
1. **Filtro Anti-Bot (`BotRegex` / `IsBotOrCrawler`)**: Descarta automaticamente requisições de crawlers, scanners e headless browsers (`googlebot`, `bingbot`, `ahrefsbot`, `semrushbot`, `nuclei`, `sqlmap`, `playwright`, `puppeteer`, `selenium`, etc.) retornando `200` sem poluir métricas.
2. **Detecção Avançada de Distros Linux & Navegadores (`EnrichOperatingSystemAndBrowser`)**:
   - Inspeciona propriedades enviadas pelo cliente (`Distribuição`, `Distro`, `Sistema / Distribuição`, `Sistema Operacional`, `SO`) e normaliza nomes oficiais: **BigLinux**, Ubuntu, Manjaro, Arch Linux, Debian, Fedora, Linux Mint, Pop!_OS, Zorin OS, Kali Linux, openSUSE, CentOS, Red Hat, EndeavourOS, Garuda Linux, Artix Linux, Deepin, elementary OS, etc.
   - Faz fallback inteligente pelo `User-Agent` via `UserAgentParser` quando o SO vier genérico (`Linux`, `Web`, `Outro`).
3. **IP Real, Provedor (ISP + ASN) e Localização Customizada**:
   - Aceita propriedades explícitas `IP do Cliente` / `IP` (ignorando `127.*` e `::1`) e `Cidade` / `Estado` / `País`.
   - Injeta automaticamente `stringProps["IP do Cliente"]` e `stringProps["Provedor"] = $"{ispName} ({asn})"` usando os bancos offline `GeoLite2-ASN.mmdb` e `GeoLite2-City.mmdb`.

### 5.2 Hardening Sincronizado do Upstream Oficial (`aptabase/aptabase`)
1. **`IngestionCache` (Single-Flight Lock)**: Evita que múltiplas requisições simultâneas com cache frio abram dezenas de conexões paralelas no PostgreSQL; todas aguardam uma única consulta compartilhada.
2. **`DailyUserHasher` (`SemaphoreSlim` + Upsert Atômico)**: Evita esgotamento de conexões do Postgres (`erro 53300`) na virada de dia UTC ou restart de container usando `ON CONFLICT DO UPDATE RETURNING` e *fail-fast* de 5s em falhas.
3. **`ResolveAppKeyAttribute` & `ResolveErrorAppKeyAttribute`**: Valida `App-Key` em memória **antes** do model binding/parse do JSON. Em `/api/v0/event` e `/api/v0/events`, chaves desconhecidas ou bloqueadas respondem `200 OK` explicativo para interromper loops infinitos de retry em SDKs (como Unity).
4. **`RejectionStats` & `RejectionStatsReporter`**: Agrupa rejeições (`unknown_key`, `missing_key`, `locked`, `rate_limit`) em memória com limite de 500 fontes/minuto e truncamento de IP/UA em 100/80 caracteres, evitando bloqueio de threads de console log.

### 5.3 Painel Inteligente de Streaming, VOD e Esportes (Frontend)
1. **Detecção Estrita de Apps de Streaming (`DashboardPage.tsx`)**:
   - Ativa `VodMediaWidget` (**Top Filmes, Séries & TV**) e `SportsWidget` (**Top Campeonatos & Jogos ao Vivo**) **somente** quando:
     - O nome do aplicativo identifica um player de streaming (`play max`, `playmax`, `iptv`, `player`), **OU**
     - Há propriedades estritas de mídia/esporte (`filme`, `série`, `título do filme`, `título da série`, `campeonato`, `partida`, `confronto`, `superliga`, `vôlei`, `canal transmissão`, `📺 canal`, etc.), **OU**
     - Há eventos estritos de reprodução (`reprodução tv`, `reprodução filme`, `reprodução episódio`, `reproduzir canal`, `assistir jogo`, `stream_start`, `play_media`, `vod_play`, `player_play`).
   - **Nota Histórica**: A persistência antiga via `localStorage` (`aptabase_stream_app_*`) foi **removida** porque causava contaminação cruzada entre apps na troca de rota; há um `useEffect` que limpa chaves residuais antigas no navegador.
2. **Classificador de Esportes & Consolidação VOD (`sports-classifier.ts`, `SportsWidget.tsx`, `VodMediaWidget.tsx`)**:
   - `VodMediaWidget` consolida episódios (removendo prefixos/sufixos `S01E06`, `T1E01`, `EP01`, anos duplicados) sob o nome principal da série e exclui títulos de jogos (`!isMatchTitle`) e canais esportivos (`!isSportsChannel`) da aba **Top Canais**.
   - `SportsWidget` classifica automaticamente partidas (`HH:MM - Time A x Time B`), campeonatos (`Brasileirão`, `Libertadores`, `Copa do Brasil`, `Champions League`, `NBA`, `UFC`, `F1`), vôlei (`Superliga`, `VNL`, times) e canais esportivos (`Premiere`, `SporTV`, `ESPN`, `CazéTV`, `Combate`, `TNT Sports`) a partir da propriedade genérica `"Canal"`.

### 5.4 Performance de Carregamento e Cache (`v2.8.5` + `v2.8.6`)
- **`useAnalyticsQueries.ts`**: Hooks `useTopEventPropsQuery` e `useTopEventsQuery` com `queryKey` unificada e `staleTime: 30_000`. Evita que `DashboardPage`, `SportsWidget`, `VodMediaWidget` e `EventWidget` disparem chamadas duplicadas ao ClickHouse.
- **`RealtimeGaugeCard.tsx`**: Compartilha as mesmas `queryKey` (`["live-geo", ...]` e `["live-sessions", ...]`) de `LiveViewPage` e `RecentSessionsList`.
- **`ConsoleLayout.tsx`**: Preload em *idle* (`requestIdleCallback`) de `DashboardPage` e `chart.js` logo após autenticação.
- **`api.ts`**: Filtra `undefined` e `null` antes de construir `URLSearchParams` (corrigindo o bug da `v2.8.5` que serializava `eventName=undefined`).
- **`StatsController.cs`**: Cache `IMemoryCache` de 20 segundos nos endpoints pesados `/_stats/top-props`, `/_stats/top-*` (`TopN`) e `/_stats/metrics`.

### 5.5 Workers em Background e Rate Limiters (`src/Program.cs`)
- **Hosted Services ativos em produção**:
  - `EventBackgroundWritter`: drena em lote o `InMemoryEventBuffer`, aplica o hash anônimo diário (`DailyUserHasher`) e grava no ClickHouse.
  - `ErrorBackgroundWritter`: drena o `InMemoryErrorBuffer`, sanitiza PII (`PiiSanitizer`) e grava em `error_events`.
  - `AlertBackgroundService`: monitora erros críticos e envia notificações via **WhatsGo** e **Telegram**, além do resumo diário configurado em `app_alert_settings`.
  - `PurgeDailySaltsCronJob`: limpa salts antigos da tabela `app_salts` garantindo privacidade LGPD/GDPR.
  - `RejectionStatsReporter`: consolida e loga a cada 60s os totais de requisições rejeitadas (`rate_limit`, `unknown_key`, `missing_key`, `locked`).
  - `ResetErrorCountCronJob`: ativo somente quando `ERROR_QUOTA_ENABLED=true`.
- **Políticas de Rate Limiting (ASP.NET Core `AddRateLimiter`)**:
  - `EventIngestion`: **20 req/s** por IP (`ResolveClientIpAddress()`).
  - `FeatureFlags`: **10 req/s** por IP.
  - `Stats`: **1.000 req/hora** por IP.
  - `SignUp`: **4 req/hora** por IP.
  - Rejeições `429` acionam `IRejectionStats.Record("rate_limit", ...)` sem gerar log por requisição.

### 5.6 Mapa de Rotas do Frontend (`src/webapp/router.tsx`) e Estado Global (Jotai)
- **Rotas Públicas (`/auth`)**: `/auth` (`LoginPage`), `/auth/register` (`RegisterPage`).
- **Rotas Autenticadas (`ConsoleLayout`)**:
  - `/` (`HomePage` — lista de aplicativos e solicitações de compartilhamento)
  - `/:id` (`DashboardPage` — painel principal com cards adaptativos e gráficos)
  - `/:id/live` (`LiveViewPage` — mapa mundial e sessões da última hora) e `/:id/live/:sessionId` (`LiveSessionDetailsPage`)
  - `/:id/sessions` (`UserSessionsPage` — histórico de sessões com filtros)
  - `/:id/funnels` (`FunnelsPage` — funis de conversão)
  - `/:id/errors` (`ErrorsPage` — erros e stacktraces)
  - `/:id/instructions` (`InstructionsPage` — guias de integração por SDK)
  - `/:id/export` (`ExportPage` — download CSV/JSON e configuração RustFS/S3)
  - `/:id/settings` (`SettingsPage` — configurações gerais, alertas WhatsGo/Telegram, compartilhamento, transferência e exclusão)
  - `/billing` (`BillingPage` — uso mensal e plano)
- **Átomos Jotai (`src/webapp/atoms/`)**:
  - `date-atoms.ts`: persiste `period` (padrão `24h`), `startDateLabel`, `endDateLabel` na URL + `localStorage` e calcula `startDateIso`, `endDateIso` e `granularity` (`hour`, `day`, `month`).
  - `location-atoms.ts`: sincroniza `searchParams` entre React Router e Jotai.
  - `widgets-atoms.ts`: persiste configuração de widgets customizados (`custom-events-chart`) por aplicativo.

---

## 6. Variáveis de Ambiente e Infraestrutura

Definidas em `src/Features/EnvSettings.cs` e injetadas via `docker-compose.yml` + `.env` (nunca commitar `.env` com segredos reais):

| Variável | Obrigatória | Descrição |
| :--- | :---: | :--- |
| `BASE_URL` | ✅ | URL pública do painel (ex.: `https://telemetry.ricardtech.top`) |
| `DATABASE_URL` | ✅ | Connection string .NET para PostgreSQL (`Server=...;Port=5432;User Id=...;Password=...;Database=...`) |
| `CLICKHOUSE_URL` | ✅* | Connection string .NET para ClickHouse (`Host=...;Port=8123;Username=...;Password=...`) |
| `AUTH_SECRET` | ✅ | Chave aleatória usada na assinatura de tokens de sessão |
| `REGION` | ❌ | Região (`SH` por padrão para Self-Hosted; `EU`/`US` habilita billing cloud) |
| `ERROR_QUOTA_ENABLED` | ❌ | Ativa cota de erros por app (`false` por padrão) |
| `EVENTS_RETENTION_DAYS` | ❌ | Retenção de eventos brutos e erros no ClickHouse, em dias (`90` por padrão). Aplicada na TTL das linhas (`EventRow`/`ErrorRow`) e no `ALTER TABLE ... MODIFY TTL` de `events`/`error_events` no boot |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_ADDRESS` | ❌ | Configuração de envio de e-mails transacionais |
| `OAUTH_GITHUB_CLIENT_ID` / `SECRET` | ❌ | Login social GitHub (callback: `{BASE_URL}/api/_auth/github/callback`) |
| `OAUTH_GOOGLE_CLIENT_ID` / `SECRET` | ❌ | Login social Google |
| `TINYBIRD_BASE_URL` / `TINYBIRD_TOKEN` | ❌* | Alternativa ao ClickHouse local (*se `CLICKHOUSE_URL` estiver vazio) |

---

## 7. Regras Críticas de Engenharia e Armadilhas Conhecidas (Leia Antes de Alterar!)

1. **NUNCA passe `undefined` ou `null` direto para `new URLSearchParams()`**:
   - No JavaScript, `new URLSearchParams({ eventName: undefined })` vira literalmente `eventName=undefined`, fazendo o ClickHouse filtrar `AND event_name = 'undefined'` e zerar todos os cards de propriedades! Utilize sempre `api.get()` de `src/webapp/fns/api.ts`, que já sanitiza parâmetros nulos/indefinidos.
2. **NUNCA persista estado de "app de streaming" em `localStorage` sem isolar por montagem**:
   - `useLocalStorage` inicializa `useState` uma única vez na montagem do componente; ao trocar de aplicativo na mesma rota `/:id`, o estado anterior vazava para outros apps. A detecção deve ser derivada exclusivamente via `useMemo` da telemetria atual + `app.name`.
3. **Cache `IMemoryCache` no `StatsController.cs`**:
   - Sempre materialize coleções com `.ToList()` dentro da factory do `GetOrCreateCachedAsync`. Nunca armazene `IEnumerable` diferido/lazy em cache.
4. **Filtro `HasReadAccessToAppFilter.cs`**:
   - Suporta `IAppScopedRequest`, parâmetro `appId` e rotas `/api/apps/{appId}/...` (usado por `AlertsController` e `S3ExportController`). Não remova o fallback de `RouteData.Values["appId"]` ao sincronizar com o upstream.
5. **Testes Unitários Frontend (`vitest`) e `vite-plugin-mkcert`**:
   - Em ambientes headless/sandbox sem `sudo` ou sem permissão em `~/.vite-plugin-mkcert`, o `vitest` pode travar tentando instalar certificado local ao carregar `vite.config.ts`. Para validar TypeScript e bundle em qualquer ambiente, execute `bun run build` (`tsc && vite build`).
6. **Build .NET local sem SDK instalado no host**:
   - Caso a máquina local não tenha o binário `dotnet` no PATH, valide o backend usando o container oficial do SDK:
     ```bash
     docker run --rm -v /home/alaxricard/Documentos/Projetos/Aptabase:/work -w /work/src mcr.microsoft.com/dotnet/sdk:10.0 dotnet build Aptabase.csproj
     ```
7. **Sem `.10` ou `.11` no Versionamento**:
   - Ao chegar no patch `.9` (ex.: `v2.8.9`), a próxima versão deve obrigatoriamente incrementar o *minor* e zerar o *patch* (`v2.9.0`).
8. **`device_model` é texto livre enviado pelo SDK**:
   - Nunca agrupe/filtre `device_model` cru: normalize com `lowerUTF8(trimBoth(replaceRegexpAll(...)))` (como em `top_n__v2`, `top_devices__v2`, `key_metrics*` e `top_props__v2`), senão o mesmo aparelho aparece como várias linhas.
   - **Dispositivos ≠ Sessões**: `session_id` é gerado no cliente e muda a cada abertura/timeout, portanto `uniqExact(session_id)` mede aberturas, não aparelhos. Use `top_devices__v2` (install_id → MAC → device_id → user_id) e exiba as três colunas separadas.
   - **`install_id` materializado**: a identidade é resolvida uma única vez na ingestão (`EventsController.ExtractInstallId`) e persistida em `events.install_id`. As queries usam `if(notEmpty(install_id), install_id, coalesce(...))`, de modo que eventos novos leem uma coluna String indexável em vez de fazer `JSONExtractString` sobre o JSON inteiro. O fallback JSON permanece apenas para linhas históricas. Requer a migration `0008`, aplicada automaticamente no boot.
9. **Gerenciamento Obrigatório no Vikunja + Triplo-Push**:
   - Toda tarefa técnica no projeto **Aptabase (Telemetry)** (ID `35`, identificador `APTABASE`) deve ser registrada no Vikunja com prioridade, prazo com hora ISO 8601, etiquetas adequadas e responsável **Antigravity Bot** (`user_id: 3`, username `bot-antigravity`).

---

## 8. Guia Prático de Desenvolvimento, Build, Release e Deploy

### 8.1 Onde ficam as versões no código
Ao elevar a versão (ex.: `v2.8.6` -> `v2.8.7`), atualizar **todos** estes arquivos:
1. `src/webapp/version.ts` (`APP_VERSION`)
2. `src/webapp/public/version.json` (`{"version":"vX.Y.Z"}`)
3. `README.md` (tag da imagem Docker no exemplo Compose)
4. `docker-compose.yml` (tag da imagem `alaxricard/aptabase:X.Y.Z`)
5. `CHANGELOG.md` (data brasileira `DD/MM/AAAA`, Keep a Changelog + `### 📊 Métricas de Código`)
6. `DOCUMENTACAO_COMPLETA.md` e `docs/DOCUMENTACAO_COMPLETA.md`

### 8.2 Comandos de Validação
```bash
# Frontend (Lint + Typecheck + Bundle)
cd /home/alaxricard/Documentos/Projetos/Aptabase/src
bun run lint
bun run build

# Backend (.NET 10 via Docker SDK)
docker run --rm -v /home/alaxricard/Documentos/Projetos/Aptabase:/work -w /work/src mcr.microsoft.com/dotnet/sdk:10.0 dotnet build Aptabase.csproj
```

### 8.3 Release Multiplataforma (GitHub + GitLab + Forgejo)
```bash
cd /home/alaxricard/Documentos/Projetos/Aptabase && /home/alaxricard/Documentos/.agents/scripts/ricard-release.sh
```

### 8.4 Build e Publicação no Docker Hub + Atualização no SRV01BR
```bash
cd /home/alaxricard/Documentos/Projetos/Aptabase
docker build -t alaxricard/aptabase:2.8.7 -t alaxricard/aptabase:latest .
docker push alaxricard/aptabase:2.8.7 && docker push alaxricard/aptabase:latest
```
No servidor **SRV01BR**:
```bash
docker pull alaxricard/aptabase:2.8.7 && docker compose up -d
```

---

## 9. Estado Atual do Projeto (04/12/2026)

- **Alterações não lançadas (working tree)**:
  - Card **Dispositivos** passou a exibir três colunas distintas (Dispositivos / Sessões / Eventos) via `top_devices__v2.liquid` + `/_stats/top-devices-detailed`; o filtro por `deviceModel` voltou a funcionar em todo o dashboard e ganhou chip em `CurrentFilters`.
  - Modelos são agrupados de forma normalizada (`Moore Threads - MTT S80` ≡ `Moore Threads MTT S80`) e a métrica fabricada **“Novos Usuários”** foi removida da UI.
  - **Alertas globais** (`platform_alert_settings` + `/api/alerts/global`) com override por app via `use_global`; transporte unificado em `AlertSender`.
  - **Retenção** padrão de 90 dias, configurável por `EVENTS_RETENTION_DAYS`, cobrindo `events` e `error_events`.
  - Validado com `tsc` + `vite build` (frontend) e `docker build --target server` (backend).
- **Versão em Produção (`v2.8.7`)**:
  - Sincronizado com `aptabase/aptabase` (`upstream/main`), incluindo proteções contra esgotamento de conexões PostgreSQL (`IngestionCache` Single-Flight e `DailyUserHasher` com `SemaphoreSlim`), rejeição pré-parse com HTTP 200 para interromper loops de SDKs e `RejectionStats` limitado.
  - Otimizações de abertura e leveza aplicadas (`v2.8.5`): unificação de `queryKey` no TanStack Query (`useAnalyticsQueries.ts`), preload em idle (`ConsoleLayout.tsx`) e cache `IMemoryCache` de 20s no `StatsController.cs`.
  - Correção de serialização de `undefined`/`null` em `api.ts` (`v2.8.6`), restaurando os cards **Top Filmes, Séries & TV** e **Top Campeonatos & Jogos ao Vivo** para apps de streaming (`Play Max`), mantendo apps não-streaming (`CDN Proxy`, `Omni Gestor`, `Pay Hub`, `Loja de Aplicativos`) limpos.
  - **Identidade de dispositivos (`v2.8.7`)**: `install_id` resolvido na ingestão e persistido em `events.install_id` (migration `0008`), com clientes PlayMax v7/Native, Max Vision, PlayMax Linux e Pay_Hub enviando identidade estável; o painel separa **Dispositivos**, **Sessões** e **Eventos**.
  - Tooling moderno configurado: **Biome**, **Vitest**, **Playwright** e **Lucide React**.
- **Pendências Conhecidas (Backlog Futuro, Não Bloqueantes)**:
  - Ajustar a assinatura do construtor em `tests/UnitTests/Features/ErrorReporting/ErrorsControllerQuotaTests.cs` (adicionar `Mock.Of<GeoIPClient>()` ou parâmetro faltante após adição de `GeoIPClient` no `ErrorsController`) para que toda a suíte `Aptabase.UnitTests.csproj` compile e execute 100%.
  - Migrar gradualmente ícones de `@tabler/icons-react` para `lucide-react` caso deseje unificar e reduzir ainda mais o tamanho do bundle JS, e avaliar manter apenas `.woff2` para a fonte `CalSans`.
  - Expandir a suíte de testes E2E em `src/e2e/` com fluxos autenticados no Playwright.

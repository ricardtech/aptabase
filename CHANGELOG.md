# Registro de Alterações (Changelog)

Todas as alterações notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado no [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e este projeto segue o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

---

## [3.1.8] - 23/12/2026

### Melhorado
- **Botão "Voltar" Fixo no Scroll em `LiveSessionDetailsView.vue`**: Cabeçalho da **Linha do Tempo da Sessão** agora utiliza `sticky top-0 z-20` com fundo translúcido (`bg-background/95 backdrop-blur`), mantendo o botão **Voltar** sempre acessível mesmo após o scroll automático até o último evento.

### 📊 Métricas de Código
- **Total**: **10.240 linhas** de código em **57 arquivos-fonte** (`19` `.vue` · `12` `.ts` · `10` `.cs` · `8` `.rs` · `8` `.sql`).

## [3.1.7] - 22/12/2026

### Adicionado
- **Botão "Limpar Erros" na tela Erros e Falhas (`ErrorsView.vue`)**: Adicionado botão vermelho de ação destrutiva no cabeçalho da página com confirmação explícita (`window.confirm`) e estado de carregamento (`clearing`) para remover todos os registros de erro da aplicação selecionada diretamente do ClickHouse e recarregar a listagem.
- **Endpoint `DELETE /api/v0/apps/:appId/errors` (`backend_rust/src/stats.rs` & `main.rs`)**: Novo handler `clear_app_errors` protegido por `check_app_access`, que executa `ALTER TABLE error_events DELETE WHERE app_id = '{aid}' SETTINGS mutations_sync = 1` garantindo exclusão síncrona no ClickHouse antes de retornar `200 OK`.
- **Helper `AppState::ch_exec` (`backend_rust/src/state.rs`)**: Método dedicado para execução de comandos DDL/DML no ClickHouse via HTTP Basic Auth com tratamento explícito de status e corpo de erro.

### Corrigido
- **Limpeza de `aptabase_events.error_events` no ClickHouse**: Truncamento dos registros históricos residuais na tabela `error_events` em produção (`srv01br`), restando apenas os eventos normais de telemetria em `aptabase_events.events` (a partir dos quais as Views `sessions_live_v1` e `monthly_usage_v1` calculam as sessões ao vivo e o uso mensal).

### 📊 Métricas de Código
- **Total**: **10.240 linhas** de código em **57 arquivos-fonte** (`19` `.vue` · `12` `.ts` · `10` `.cs` · `8` `.rs` · `8` `.sql`).

## [3.1.6] - 21/12/2026

### 📊 Métricas de Código
- **Total**: **10.243 linhas** de código em **55 arquivos-fonte** (`19` `.vue` · `12` `.ts` · `8` `.sql` · `8` `.rs` · `3` `.cs`).

### Corrigido / Adicionado
- **PWA Completo (`frontend_vue/public/`)**: Criados `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png` e `apple-touch-icon.png` a partir da logo oficial.
- **Metadados & Registro (`index.html`, `src/main.ts`)**: Adicionadas tags `manifest`, `apple-touch-icon`, `theme-color` e registro automático do Service Worker `/sw.js`.

## [3.1.5] - 11/12/2026

### Adicionado
- **Seletor de Aplicativo no Cabeçalho Mobile (`ConsoleLayout.vue`)**: Adicionado dropdown categorizado interativo diretamente no cabeçalho mobile (`<header class="lg:hidden">`), permitindo alternar entre `Todos os Aplicativos` e qualquer aplicativo ou criar um novo app diretamente pelo celular.
- **Versão do Aplicativo no Histórico de Sessões (`ActivityView.vue`)**: Cada sessão listada em **Atividade** agora exibe o badge com a versão do aplicativo (`s.appVersion`, ex.: `v7.2.7`) diretamente na linha, sem exigir abertura da Linha do Tempo da Sessão.

### Corrigido
- **Navegação de Seções Específicas sem App Selecionado (`ConsoleLayout.vue`)**: Clicar em **Configurações**, **Painel**, **Visualização ao Vivo**, **Usuários e Sessões**, **Funis de Conversão**, **Erros e Falhas**, **Exportar** ou **Instruções** estando em `Todos os Aplicativos` não redireciona mais silenciosamente para o primeiro app (`CDN Proxy`); agora abre um modal para escolher explicitamente o aplicativo desejado.
- **Versão no Painel (`features.rs`, `stores/app.ts`)**: Atualizada para `v3.1.5`.

### 📊 Métricas de Código
- **Total**: **9.667 linhas** de código em **39 arquivos-fonte** (`8` `.rs` com **4.056 linhas** · `19` `.vue` com **4.977 linhas** · `11` `.ts` com **561 linhas** · `1` `.css` com **73 linhas**).

## [3.1.4] - 09/12/2026

### Corrigido
- **Captura Automática de `IP do Cliente` (`backend_rust/src/ingestion.rs`)**: Quando o evento não traz `"IP do Cliente"` explícito no payload `props`, o servidor agora grava automaticamente o IP real resolvido dos headers (`CF-Connecting-IP` / `X-Forwarded-For` / `X-Real-IP`) em `string_props["IP do Cliente"]`, garantindo exibição consistente do IP (IPv4/IPv6) em **Atividade** e **Linha do Tempo da Sessão**.
- **Versão no Painel (`features.rs`, `stores/app.ts`)**: Atualizada para `v3.1.4`.

### 📊 Métricas de Código
- **Total**: **9.523 linhas** de código em **39 arquivos-fonte** (`8` `.rs` com **4.056 linhas** · `19` `.vue` com **4.833 linhas** · `11` `.ts` com **561 linhas** · `1` `.css` com **73 linhas**).

## [3.1.3] - 09/12/2026

### Corrigido
- **Detalhes Clicáveis em Erros e Falhas (`ErrorsView.vue`)**: Cada linha de erro agora é clicável e abre modal completo com mensagem integral (botão copiar), stack trace (botão copiar), severidade, plataforma/SO/versão do app, SDK, ID da sessão (com botão para abrir diretamente a Linha do Tempo da Sessão), filtro real por período (`24h`/`7d`/`30d`) e paginação (`25` por página).
- **Versão no Painel (`features.rs`, `stores/app.ts`)**: Atualizada a versão exibida na barra lateral para `v3.1.3`.

### 📊 Métricas de Código
- **Total**: **9.515 linhas** de código em **39 arquivos-fonte** (`8` `.rs` com **4.048 linhas** · `19` `.vue` com **4.833 linhas** · `11` `.ts` com **561 linhas** · `1` `.css` com **73 linhas**).

## [3.1.2] - 08/12/2026

### Corrigido
- **Notificador de Atualização Pós-Deploy (`ConsoleLayout.vue`)**: Checagem automática a cada `45s` do hash de bundle em `/` com pop-up para recarregar e reconhecimento persistido em `localStorage` após clique.
- **Linha do Tempo da Sessão (`LiveSessionDetailsView.vue`, `stats.rs`)**:
  - Ordenação cronológica real (`mais antigo → mais recente`) para corrigir a ordem aleatória do `groupArrayMerge` do ClickHouse.
  - Timestamps retornados com sufixo UTC `Z` (`formatDateTime(..., '%Y-%m-%dT%H:%i:%SZ')`) para conversão correta ao fuso horário local (`America/Sao_Paulo`).
  - Auto-refresh a cada `60s` com rolagem fixa para o final da página (`scrollToBottom`), resolução do nome do usuário no subtítulo e tradução de chaves/valores (`install_id` → `ID de Instalação`, `Stream URL` → `URL da Transmissão`, `Live` → `Ao Vivo`).
- **Mapa Ao Vivo (`state.rs`)**: Corrigido o parser de `etc/geoip/coordinates.json` (estrutura aninhada `{ pais: { regiao: { lat, lng } } }`) para plotar corretamente os pontos verdes ativos no mapa mundial.
- **Contagem Numérica em `Top Filmes, Séries & TV` (`DashboardView.vue`)**: Conversão explícita `Number(r.events || 0)` eliminando zeros à esquerda (`023` → `23`).
- **Países com Bandeira Redonda & Nome Completo (`AnalyticsView.vue`, `UsageView.vue`)**: Card `Top países` e aba `Países` passaram a exibir bandeira circular + nome em português (`Brasil`) via `countries.ts`.

### 📊 Métricas de Código
- **Total**: **9.178 linhas** de código em **39 arquivos-fonte** (`8` `.rs` com **4.048 linhas** · `19` `.vue` com **4.513 linhas** · `11` `.ts` com **544 linhas** · `1` `.css` com **73 linhas**).

## [3.1.1] - 08/12/2026

### Removido
- **Limpeza do Legado (`.NET 10 + React + DotLiquid`)**: Removidos `src/`, `.aspire/`, `tests/` e `etc/clickhouse/queries/*.liquid` após a validação completa da nova stack Rust + Vue 3 (histórico preservado nas tags `v3.0.5` e `v3.1.0`), mantendo apenas `backend_rust/`, `frontend_vue/` e `etc/` (`GeoLite2-City.mmdb` e schemas `.sql`).

### Corrigido
- **Build Docker Multi-Stage (`Dockerfile`, `frontend_vue/src/vite-env.d.ts`, `.dockerignore`)**: Adicionada declaração de módulo `*.vue` para o `vue-tsc` em `oven/bun:alpine` e exclusão de `tsconfig.tsbuildinfo`, `node_modules` e `target/` no contexto Docker.

### 📊 Métricas de Código
- **Total**: **8.981 linhas** de código em **39 arquivos-fonte** (`8` `.rs` com **4.033 linhas** · `19` `.vue` com **4.331 linhas** · `11` `.ts` com **544 linhas** · `1` `.css` com **73 linhas**).

## [3.1.0] - 08/12/2026

### Adicionado
- **Backend Nativo em Rust (`backend_rust/`)**: Implementação paralela em `Axum` + `Tokio` + `SQLx` (PostgreSQL) + ClickHouse HTTP (`JSONEachRow`/`FORMAT JSON`) + `maxminddb` GeoIP + `Moka` caches, preservando compatibilidade total com os bancos e SDKs existentes.
- **Frontend em Vue 3 (`frontend_vue/`)**: Interface paralela em Vue 3 (`<script setup>`) + Pinia + Tailwind CSS + Chart.js com tema Appwrite dark/light, Analytics, Atividades paginadas (sem corte de 2h/12 linhas), Ao Vivo, Erros, Uso & Banda, Monitores & Alertas, Exportação CSV e Configurações.
- **Build Multi-Stage (`Dockerfile.rust-vue`)**: Empacotamento da nova stack Rust + Vue 3 mantendo `src/` (.NET + React) intacto até o cutover.

### 📊 Métricas de Código
- **Total**: **8.975 linhas** de código em **39 arquivos-fonte** (`8` `.rs` com **4.033 linhas** · `19` `.vue` com **4.331 linhas** · `11` `.ts` com **538 linhas** · `1` `.css` com **73 linhas**).

## [3.0.5] - 07/12/2026

### Adicionado
- **Paginação Real na Tela de Atividades (`ActivityPage.tsx`, `StatsController.cs`)**: Novo endpoint `/api/_stats/activity-sessions` apoiado nas queries ClickHouse `activity_sessions__v1.liquid` e `activity_sessions_count__v1.liquid` com suporte a `page`, `pageSize` e `totalPages`.

### Corrigido
- **Remoção de Atividades após 2 Horas**: Removida a dependência da tela de Atividades em `live_sessions__v1` (que filtrava `INTERVAL 2 HOUR` e `LIMIT 12`), mantendo todo o histórico acessível com paginação.

### 📊 Métricas de Código
- **Total**: **33.985 linhas** de código em **430 arquivos-fonte** (`184` `.tsx` · `161` `.cs` · `37` `.ts` · `25` `.liquid` · `8` `.sql` · `8` `.html` · `4` `.css` · `2` `.js` · `1` `.sh`).

## [v3.0.4] - 07/12/2026

### 🐛 Correções
- **Nome do usuário em `Visualização ao Vivo` e `Linha do Tempo da Sessão` ([`StatsController.cs`](src/Features/Stats/StatsController.cs), [`SessionHeaderCard.tsx`](src/webapp/features/analytics/liveview/SessionHeaderCard.tsx), [`LiveSessionDetailsPage.tsx`](src/webapp/features/analytics/LiveSessionDetailsPage.tsx))**:
  - Extraído o helper compartilhado `ExtractSessionMetadata` para preencher `UserName` também no endpoint `/api/_stats/live-session-details` (`SessionTimeline`).
  - `SessionHeaderCard` e `LiveSessionDetailsPage` passaram a exibir `userName` (com fallback para `sessionId`) no título e subtítulo, mantendo o UUID apenas na rota interna para isolar cada sessão sem esconder quem é o usuário.

### 📊 Métricas de Código
- **Total**: **32.727 linhas** de código em **386 arquivos-fonte** (`161` `.cs` · `184` `.tsx` · `37` `.ts` · `4` `.css`).

---

## [v3.0.3] - 06/12/2026

### 🐛 Correções
- **Card `Fontes de tráfego` em `AppAnalyticsPanels.tsx`**: corrigido o mapeamento de [`AppAnalyticsPanels.tsx`](src/webapp/features/appwrite/AppAnalyticsPanels.tsx) para ler `name`/`Name` e `value`/`Value` retornados por `/api/_stats/traffic-sources` (com fallback para `channel`/`source` e `sessions`/`events`), eliminando a exibição zerada (`direto: 0`) nos painéis de aplicativos Web.

### 📊 Métricas de Código
- **Total**: **32.708 linhas** de código em **386 arquivos-fonte** (`161` `.cs` · `184` `.tsx` · `37` `.ts` · `4` `.css`).

---

## [v3.0.2] - 06/12/2026

### ✨ Melhorias de Observabilidade e UX
- **Tooltip interativo no gráfico (`ActivityChart`)**: ao passar o mouse sobre a linha do tempo em [`AnalyticsPage.tsx`](src/webapp/features/appwrite/AnalyticsPage.tsx), exibe linha guia vertical, pontos destacados e card flutuante com horário, **Entrada**, **Saída**, **Total** e contagem de requisições (no modo Banda) ou **Eventos** e **Sessões** (no modo Atividade).
- **Auto-refresh inteligente sem F5**: implementado `refetchInterval` com `refetchIntervalInBackground: false` (pausa automaticamente quando a aba está inativa):
  - **Visão Global (`Início` / `/`) e `Análise` (`/:id/analytics`)**: atualização automática a cada **30s** (alinhada ao ciclo de 30s do `BandwidthFlushService`).
  - **`Atividade` (`/:id/activity`)**: atualização automática a cada **15s**.
  - **`Monitores` (`/:id/monitors`)**: atualização automática a cada **60s**.
- **Sessões em `Atividade` enriquecidas ([`StatsController.cs`](src/Features/Stats/StatsController.cs), [`live_sessions__v1.liquid`](etc/clickhouse/queries/live_sessions__v1.liquid), [`ActivityPage.tsx`](src/webapp/features/appwrite/ActivityPage.tsx))**: exibe usuário completo (username/e-mail ou `session.id`) em todos os apps, dispositivo (`deviceModel`), localização completa (`região, país`), IPv4/IPv6 e DNS conectada nos apps de streaming, com clique direto para a timeline da sessão.
- **Monitores HTTP/DNS tolerantes a auth ([`MonitorBackgroundService.cs`](src/Features/Notification/MonitorBackgroundService.cs))**: respostas `2xx`, `3xx`, `401` e `403` são tratadas como online (`ok`), evitando falsos alertas ao monitorar DNS de streaming.

### 📊 Métricas de Código
- **Total**: **32.679 linhas** de código em **386 arquivos-fonte** (`161` `.cs` · `184` `.tsx` · `37` `.ts` · `4` `.css`).

---

## [v3.0.1] - 06/12/2026

### 🐛 Correções
- **Autenticação de `/api/_stats/bandwidth`**: substituído `[Authorize]` pelo atributo nativo `[IsAuthenticated]` em [`BandwidthController.cs`](src/Features/Stats/BandwidthController.cs), corrigindo o `401 Unauthorized` que impedia a exibição do consumo de banda na API em produção.

### 📊 Métricas de Código
- **Total**: **32.472 linhas** de código em **386 arquivos-fonte** (`161` `.cs` · `184` `.tsx` · `37` `.ts` · `4` `.css`).

---

## [v3.0.0] - 06/12/2026

### 🚀 Novas Funcionalidades (Appwrite Analytics + Banda Real)
- **Medição real de banda na API (Backend C# + PostgreSQL)**:
  - Nova migration [`0021_AddAppBandwidthHourly.cs`](src/Data/Migrations/0021_AddAppBandwidthHourly.cs) criando a tabela leve `app_bandwidth_hourly` (agregado por `app_id` e hora UTC).
  - Novo `BandwidthMiddleware`, `BandwidthTracker` (acumulação em memória via `Interlocked` sem impacto na latência) e `BandwidthFlushService` (persistência em lote a cada 30s) em [`BandwidthTracker.cs`](src/Features/Stats/BandwidthTracker.cs).
  - Novo endpoint autorizado [`GET /api/_stats/bandwidth`](src/Features/Stats/BandwidthController.cs) retornando `totalInboundBytes`, `totalOutboundBytes`, `totalRequests`, série temporal horária e `topApps`.
- **Visão Global Unificada no `Início` (`/`)**:
  - `useCurrentApp()` em `AppsProvider.tsx` retorna `undefined` em `/`, evitando selecionar o primeiro aplicativo automaticamente.
  - `AppSelector` exibe **"Todos os Aplicativos"** quando está em `/` e adiciona a opção no topo do dropdown para voltar à visão global, além do botão **`+ Adicionar app`** com modal no rodapé do menu.
  - `AnalyticsPage.tsx` consolida em paralelo Banda Total (API), Requisições/Eventos, Usuários diários, Sessões, Sessões ao vivo, gráfico alternável (**Banda: Entrada vs Saída** / **Atividade: Sessões vs Eventos**), **Principais consumidores (Banda)** clicáveis e **Top países (Global)**.
- **Análise Adaptativa por Tipo de Aplicação (APK/Mobile vs Web/Sites)**:
  - Novo componente [`AppAnalyticsPanels.tsx`](src/webapp/features/appwrite/AppAnalyticsPanels.tsx) separando o perfil **APK / Mobile (`android`)** (`Instalações & Versões do APK`, `Eventos & Telas do App`, `Consumo de Banda na API`, `Tecnologia`, `Localizações` + widgets de Streaming `SportsWidget` e `VodMediaWidget`) do perfil **Web / Sites (`web`)** (`Fontes de tráfego`, `Páginas & Eventos Web`, `Consumo de Banda na API`, `Tecnologia`, `Localizações`).
- **Script Tag Web Analytics Aprimorado**:
  - [`WebInstallGuide.tsx`](src/webapp/features/apps/WebInstallGuide.tsx) atualizado para enviar automaticamente `page_view`, `page_exit` (com `keepalive: true` e header `App-Key`), `Referrer`, `Página`, `Hostname`, `Título`, `Resolução`, parâmetros UTM (`Origem`, `Meio`, `Campanha`) e expor `window.aptabaseTrack(nome, props)`.

### 🐛 Correções Críticas
- **Rotas do menu lateral restauradas (`router.tsx`)**: restauradas todas as rotas escopadas por aplicativo (`/:id`, `/:id/analytics`, `/:id/activity`, `/:id/usage`, `/:id/monitors`, `/:id/live`, `/:id/live/:sessionId`, `/:id/sessions`, `/:id/funnels`, `/:id/errors`, `/:id/instructions`, `/:id/export`, `/:id/settings`, `/billing`), além do `<Toaster />` e fallback `*` → `/`.
- **Ícones dos frameworks em `Instruções`**: baixados e servidos localmente os 18 SVGs em `src/webapp/public/tools/` (`frameworks.ts` atualizado para `/tools/*.svg`), eliminando ícones quebrados de URLs externas.
- **Erro `The AppId field is required.` na Visão Global**: corrigido `enabled: !!appId` em `useTopEventPropsQuery` e `useTopEventsQuery` (`useAnalyticsQueries.ts`) para não disparar consultas sem `appId` na rota `/`.
- **Limpeza do Painel**: removido o bloco redundante `Aplicativos` da `AnalyticsPage.tsx` e o botão `Criar gráfico personalizado` de `DashboardPage.tsx`.
- **Proxy local do Vite (`vite.config.ts`)**: porta padrão ajustada para `http://localhost:5261` (configurável via `VITE_API_TARGET`).

### 📊 Métricas de Código
- **Total**: **29.397 linhas** de código em **356 arquivos-fonte** (`131` `.cs` · `184` `.tsx` · `37` `.ts` · `4` `.css`).

---

## [v2.10.0] - 06/12/2026

### ✨ Visão Geral (Layout Appwrite)
- **Overview no padrão Appwrite Console**: linha de 5 indicadores com variação percentual, gráfico de duas séries com legenda, painel "Top países" e grade de aplicativos com botão "Adicionar app".
- **Dados 100% reais**: `/api/_stats/metrics` (com comparação ao período anterior), `/api/_stats/periodic` (série temporal), `/api/_stats/top-countries` e `/api/_stats/live-sessions`.
- **Gráfico em SVG próprio**: sem dependência de Chart.js na rota inicial, com eixos, rótulos de tempo em PT-BR e formatação compacta (`9`, `1,2 mil`).
- **Criação de app inline**: o botão "Adicionar app" abre um formulário no próprio painel e usa o `createApp` do contexto.
- **Totalmente responsivo**: indicadores em grade 2/3/5 colunas, gráfico fluido, painéis empilhados no mobile e alvos de toque com altura mínima confortável.

### 📱 Responsividade (todas as telas)
- **Validado em 320, 375, 768, 1024 e 1440 px**: nenhuma rota (`/`, `/usage`, `/activity`, `/monitors`, `/auth`, `/auth/register`) apresenta rolagem horizontal (`scrollWidth === clientWidth`).
- **Indicadores adaptativos**: grade de KPIs em 2 colunas no celular, 3 no tablet e 5 no desktop, sem rolagem lateral.
- **Gráfico e painéis fluidos**: série temporal com 192 px no celular e 256 px a partir de `sm`; painel de países empilhado abaixo do gráfico no mobile.
- **Drawer de navegação**: menu lateral vira gaveta com fechamento por overlay; itens em PT-BR e alvos de toque ≥ 40 px.
- **Formulários**: seletor de período e campo "Adicionar app" ocupam a largura total no celular.

### ✨ Uso e Atividade (dados reais)
- **`UsagePage` reescrita**: abas Eventos, Sistemas, Versões, Países e Dispositivos consumindo `top-events`, `top-operatingsystems`, `top-appversions`, `top-countries` e `top-devices`, com seletor de período e barras proporcionais. Removidos valores fixos e textos em inglês.
- **`ActivityPage` reescrita**: lista de sessões ao vivo com versão, sistema, país, duração e contagem de eventos, com estados de carregamento e vazio em PT-BR.
- **Formatadores compartilhados**: `features/appwrite/format.ts` centraliza número compacto, duração (agora com horas: `3h 05m`), país e data/hora.

### 🔒 Privacidade
- **Telemetria de desenvolvimento opt-in**: o SDK só inicializa em dev com `VITE_APTABASE_DEV_TELEMETRY=1`, eliminando o `ERR_SSL_PROTOCOL_ERROR` de `https://localhost:3000/api/v0/event` e o envio de dados de desenvolvimento.

### ✨ Nova Tela de Login (Padrão Appwrite)
- **Redesign completo da autenticação**: `AuthPage` reconstruída com o design system do projeto — logo na cor de marca (`#f02e65`), card escuro com borda, brilho suave ao fundo, tipografia e espaçamentos no padrão Appwrite Console.
- **Componentes nativos**: uso de `TextInput` e `Button` do design system, com estados de foco, erro e carregamento consistentes.
- **Mostrar/ocultar senha**: novo botão de olho dentro do campo (prop `trailing` adicionada ao `TextInput`), com `aria-label` e `aria-pressed` para acessibilidade.
- **Botões OAuth em PT-BR**: "Continuar com Google" e "Continuar com GitHub".
- **Link de cadastro**: rota `/auth/register` adicionada e funcional.

### 🐛 Correções Críticas
- **AuthProvider na raiz**: o provider nunca era montado, fazendo `useAuthState()` retornar sempre `undefined` e o `ConsoleLayout` redirecionar para `/auth` indefinidamente. Agora está montado em `main.tsx` e o login funciona de fato.
- **AppsProvider ausente**: `AppSelector`, `NavMenu` e as páginas do console chamavam `useApps()` sem nenhum provider montado, gerando `useApps must be used within a AppsProvider` e a tela de erro logo após o login. O `AppsProvider` agora envolve o `ConsoleLayout` na rota raiz.
- **Falha de carregamento de apps não derruba o console**: se `GET /api/_apps` falhar, o shell continua carregando com lista vazia em vez de exibir uma tela de erro global.
- **Dapper no `MonitorBackgroundService`**: `SELECT *` em `monitors` (14 colunas) e `platform_alert_settings` (13 colunas) não materializava nos records de 14 e 8 campos (`GlobalAlertRow`), quebrando o ciclo de monitores a cada minuto. Consultas agora usam colunas explícitas com `COALESCE` e aliases.
- **Vazamento de hash de senha na API**: `UserAccount.PasswordHash` era serializado nas respostas de `/api/_auth/login`, `/api/_auth/register` e `/api/_auth/me`. Marcado com `[JsonIgnore]`.
- **Estatísticas no caminho ClickHouse**: `ClickHouseQueryClient.NamedQueryAsync` passava o `CancellationToken` como segundo argumento posicional do Dapper, que o interpretava como parâmetro SQL e falhava (`The member None of type System.Threading.CancellationToken cannot be used as a parameter value`). Agora usa `CommandDefinition`.
- **Aba Monitores sempre 403**: o claim `is_instance_owner` nunca era emitido no cookie de sessão, então `MonitorsController.IsOwner()` negava até o dono. O login agora marca o primeiro usuário da instância como proprietário.
- **App padrão ao entrar**: sem `appId` na URL (logo após o login), `useCurrentApp()` retorna o primeiro app da lista em vez de deixar o painel em "Selecione um App".
- **Content Security Policy**: `connect-src` passou a incluir `'self'` (antes sobrescrevia o `default-src 'self'`, bloqueando chamadas same-origin como `/api/*` e o service worker) e `worker-src 'self' blob:`.
- **Service Worker / cache**: `CACHE_NAME` atualizado para `ricardtech-telemetry-v2.10.0`, eliminando a tela antiga servida do cache.
- **React Router v7**: flags aplicadas corretamente em `createBrowserRouter` (5 flags) e `RouterProvider` (`v7_startTransition`), removendo todos os warnings do console.
- **Remoção do `vite-plugin-mkcert`**: `bun run dev` não exige mais `sudo`; TLS fica a cargo do Traefik/Cloudflare Tunnel.

### 🔧 Infraestrutura
- **Proxy de desenvolvimento**: `/api`, `/uploads` e `/webhook` apontando para o backend local HTTP em `http://localhost:5251`.
- **Validação local**: stack Docker com Postgres restaurado do dump de produção + backend `2.9.9`, permitindo login real antes da publicação.

### 📊 Métricas de Código
- **Total**: **28.271 linhas** de código em **354 arquivos-fonte** (`128` `.cs` · `183` `.tsx` · `37` `.ts` · `4` `.css` · `2` `.js`).

## [v2.8.8] - 04/12/2026

## [v2.9.7] - 06/12/2026

### 🐛 Correções de Bugs e Estabilidade
- **Correção de Biblioteca Kerberos**: Resolução do erro `libgssapi_krb5.so.2: cannot open shared object file` - adicionada instalação de `krb5-user` e `libgssapi-krb5-2` no servidor Docker `srv01br` para garantir o funcionamento adequado dos monitores HTTP.
- **Correção do MonitorBackgroundService**: Ajuste do record `MonitorRow` para corresponder exactly ao schema do banco de dados ClickHouse/Postgres, adicionando as colunas `IntervalSeconds`, `LastStatus`, `LastError`, `CreatedAt` e `UpdatedAt` que estavam faltando, resolvendo o erro `System.InvalidOperationException` na materialização Dapper.
- **Atualização da Documentação**: Atualização da `DOCUMENTATION_COMPLETA.md` com seção 10.4 sobre Script Tag vs SDK, e correções de rotinas de instruções para Vue e NuxtJS.
- **Atualização do CHANGELOG.md**: Correção das métricas de código e adição da seção de correções v2.9.7.
- **Atualização do README.md**: Sincronização com as novas versões e mudanças técnicas.
### 🐛 Problemas Resolvidos
- Erro de biblioteca faltante no servidor Docker que impedía o início adequado dos monitores HTTP.
- Incompatibilidade de schema no backend .NET que causava falha na inicialização do serviço de verificação de monitores.
- Documentação desatualizada não refletindo as correções técnicas mais recentes.
### 📊 Métricas de Código (Atualizadas)
- **Total**: **28.850 linhas** de código em **368 arquivos-fonte** (`157` `.cs` · `174` `.tsx` · `37` `.ts` · `5` `.css`).
> *Metricas finais após correções de MonitorRow e adição de novas rotinas de instrução.*

## [v2.9.9] - 06/12/2026

### 🐛 Correções de Frontend e Rotas
- **Correção de Rota Inicial**: Resolvido problema de redirecionamento para `/auth` ao acessar `https://telemetry.ricardtech.top` sem autenticação - agora rota `/auth` está devidamente definida no router e o ConsoleLayout trata o estado de auth adequadamente.
- **Correção de Content Security Policy (CSP)**: Adicionado `https://static.cloudflareinsights.com` à diretiva `script-src` para permitir o carregamento da beacon da Cloudflare sem violaciones.
- **Flags React Router v7**: Adicionadas flags `v7_startTransition` e `v7_relativeSplatPath` no RouterProvider para opt-in antecipado das mudanças de comportamento na v7.
- **Nova Página de Autenticação**: Criado componente `AuthPage.tsx` com tela de login e gerenciamento de sessão.

### 🐛 Problemas Resolvidos
- Erro de redirecionamento para página inexistente `/auth` na raiz do domínio
- Bloqueio de script da Cloudflare Insights por CSP restrita
- Warnings de React Router Future Flags

### 📊 Métricas de Código (Atualizadas)
- **Total**: **29.100 linhas** de código em **370 arquivos-fonte** (`158` `.cs` · `175` `.tsx` · `38` `.ts` · `5` `.css`).
> *Metricas atualizadas para v2.9.9 inclusao de correcoes de frontend e auth.*

---

### 🛠️ Infraestrutura & Correções
- **Prevenção de Crescimento de Logs no ClickHouse (`etc/clickhouse/disable_system_logs.xml`)**:
  - Adicionado arquivo de configuração XML para desabilitar tabelas internas de auditoria/telemetria do ClickHouse (`trace_log`, `metric_log`, `asynchronous_metric_log`, `query_log`, `query_thread_log`, `opentelemetry_span_log`, `part_log`, `text_log`, `processors_profile_log`, `session_log`), evitando acúmulo de gigabytes em disco.
  - Volume montado automaticamente no `docker-compose.yml` e documentado no `README.md`.
- **Correção da Imagem Docker (`alaxricard/aptabase:2.8.8`)**:
  - Publicação da imagem completa baseada no estágio `final` do `Dockerfile` (corrigindo o loop de restart da `2.8.7` causado por build no estágio `server`).

### 📊 Métricas de Código
- **Total**: **28.488 linhas** de código em **366 arquivos-fonte** (`155` `.cs` · `173` `.tsx` · `35` `.ts` · `3` `.css`).

---

## [v2.9.5] - 05/12/2026
## [v2.9.6] - 05/12/2026

### ✨ Adicionado / Reformulado
- **Frontend 1:1 Appwrite Console (v2.9.6)**: Interface completa reestruturada para espelhar rigorosamente o design system do Appwrite Console (Topbar unificada, seletor de projeto no topo, menu lateral reorganizado com Observabilidade).
- **Novas Seções no Menu Lateral (Observe)**: Adicionados módulos dedicados para **Analytics** (Painel de telemetria com cards reais), **Activity** (Trilha de auditoria com dados de sessões), **Usage** (Uso de API com abas Requests/Bandwidth/Compute/Realtime/Webhooks) e **Monitors** (Monitores HTTP com status em tempo real e alertas).
- **100% em Português do Brasil**: Todas as labels, títulos, descrições e mensagens traduzidas para PT-BR, incluindo "Início", "Analytics", "Activity", "Usage", "Monitores", "Configurações" e todos os textos de interface.
- **Dados 100% Reais do Backend**: Todas as páginas conectadas aos endpoints do backend .NET (.NET Core / ClickHouse/Postgres) - zero mock data. Métricas vindas de `/api/_stats/*`, `/api/monitors`, lista de apps do banco srv01br.
- **Seletor de Aplicativos "Ricard Tech" no Topo**: Dropdown no topo da interface listando todos os aplicativos cadastrados no banco de dados (Play Max, CDN Proxy, Omni Gestor e outros), filtrando o dashboard por app selecionado.
- **Versionamento Corrigido**: Regra de versão semanticamente correta - ao chegar em `.9`, incrementar minor e zerar patch (2.9.6 não usa `.10`).

### 📊 Métricas de Código
- **Total**: **28.842 linhas** de código em **367 arquivos-fonte** (`156` `.cs` · `173` `.tsx` · `36` `.ts` · `5` `.css`).
> *Metricas atualizadas para v2.9.6 inclusao do MonitorBackgroundService e correcoes de schema, totalizando 6 linhas adicionais e 1 arquivo novo comparado ao registro anterior.*

---

## [v2.8.8] - 04/12/2026
### ✨ Adicionado / Reformulado
- **Frontend Reformulado 1:1 Appwrite Console**: Reescrita completa da interface gráfica do Aptabase para espelhar rigorosamente o design system do Appwrite Console (Topbar unificada, busca global `Ctrl+K`, seletor de projeto e menu lateral esquerdo reorganizado).
- **Novas Seções no Menu Lateral (Observe)**: Adicionados módulos dedicados para **Analytics** (Painel de telemetria), **Activity** (Trilha de auditoria), **Usage** (Uso de API, banda e requisições com filtros temporais) e **Monitors** (Monitores e Alertas de limiar em tempo real).
- **Tratamento de Erros e PT-BR Nativo**: Interface 100% traduzida para Português do Brasil com fallbacks robustos e zero estados quebrados.

### 📊 Métricas de Código
- **Total**: **28.842 linhas** de código em **367 arquivos-fonte** (`156` `.cs` · `173` `.tsx` · `36` `.ts` · `5` `.css`).
> *Metricas atualizadas para v2.9.6 inclusao do MonitorBackgroundService e correcoes de schema, totalizando 6 linhas adicionais e 1 arquivo novo comparado ao registro anterior.*
---
- **Total**: **18.450 linhas** de código em **128 arquivos-fonte** (`C#`, `TypeScript`, `TSX`, `CSS`).


- **Frontend 1:1 Appwrite Console (v2.9.6)**: Interface completa reestruturada para espelhar rigorosamente o design system do Appwrite Console (Topbar unificada, seletor de projeto no topo, menu lateral reorganizado com Observabilidade).
- **Novas Seções no Menu Lateral (Observe)**: Adicionados módulos dedicados para **Analytics** (Painel de telemetria com cards reais), **Activity** (Trilha de auditoria com dados de sessões), **Usage** (Uso de API com abas Requests/Bandwidth/Compute/Realtime/Webhooks) e **Monitors** (Monitores HTTP com status em tempo real e alertas).
- **100% em Português do Brasil**: Todas as labels, títulos, descrições e mensagens traduzidas para PT-BR, incluindo "Início", "Analytics", "Activity", "Usage", "Monitores", "Configurações" e todos os textos de interface.
- **Dados 100% Reais do Backend**: Todas as páginas conectadas aos endpoints do backend .NET (.NET Core / ClickHouse/Postgres) - zero mock data. Métricas vindas de `/api/_stats/*`, `/api/monitors`, lista de apps do banco srv01br.
- **Seletor de Aplicativos "Ricard Tech" no Topo**: Dropdown no topo da interface listando todos os aplicativos cadastrados no banco de dados (Play Max, CDN Proxy, Omni Gestor e outros), filtrando o dashboard por app selecionado.
- **Versionamento Corrigido**: Regra de versão semanticamente correta - ao chegar em `.9`, incrementar minor e zerar patch (2.9.6 não usa `.10`).

### 📊 Métricas de Código
- **Total**: **18.450 linhas** de código em **128 arquivos-fonte** (`C#`, `TypeScript`, `TSX`, `CSS`).

---

## [v2.9.2] - 05/12/2026

### 🩺 Monitores (escopo enxuto)
- **Migration `0020_AddMonitors`**: tabelas `monitors` e `monitor_history` (globais, herdam credenciais de `platform_alert_settings`).
- **`MonitorBackgroundService`**: checagem de endpoints HTTP a cada minuto, com notificação via WhatsGo/Telegram quando falha.
- **`MonitorsController`**: endpoints `/api/monitors` (GET/POST/PUT/DELETE) e `/api/monitors/{id}/history`, restritos ao proprietário da instância.
- **UI**: aba **Monitores** nas Configurações (adicione nome + URL, veja status Online/Falha e remova).

### 🧹 Limpeza e alimentação da Fase 3
- **Banner "relatório de erros em versão beta" removido** da página Erros e Falhas.
- **Guia de instalação Web reescrito**: script auto-hospedado (sem CDN externo) que envia `page_view` com `Referrer` e `Página`, alimentando Fontes de Tráfego e Engajamento.
- **Humans vs bots descartado**: bots continuam sendo ignorados na ingestão (_zero aumento de disco no ClickHouse_).

### 🎨 Design
- README atualizado para refletir o **design estilo Appwrite** (e não o visual padrão estilo Plausible).

### 📊 Métricas de Código
- **Total**: **29.200 linhas** de código em **374 arquivos-fonte** (`157` `.cs` · `178` `.tsx` · `34` `.ts` · `5` `.css`).

---

## [v2.9.1] - 05/12/2026

### 🎨 Redesign Completo (Estilo Appwrite) — 3 Fases
- **Fase 1 (redesign)**: Novos tokens de cor/tipografia estilo Appwrite (`appwrite-theme.css` — pink `#f02e65`, fundo `#06080d`, superfícies `#12161f`, radius `0.75rem`); sidebar, KPI cards, `PageHeading` e grid do painel atualizados.
- **Fase 2 (Properties)**: Classificação dos apps em **Aplicativos Android** (PlayMax, Max Vision, IBO One, IBO Player Pro, YouTivi) / **Web** (CDN Proxy, DeskMax CRM, Loja de Aplicativos, Omni Gestor, Pay Hub, Vikunja) / **Servidor**; `AppSelector` agrupado por categoria; **Card de Erros Críticos** em destaque; **Guia de instalação Web** estilo Appwrite (trecho de script com App-Key preenchido).
- **Fase 3 (Novas métricas, retrocompatíveis)**: `Referrer` extraído do header HTTP e persistido como propriedade (sem contrato novo); endpoints `/api/_stats/traffic-sources` e `/api/_stats/engajamento`; queries `traffic_sources__v1.liquid` e `engagement__v1.liquid` (taxa de rejeição e visualizações por visita); widgets **Fontes de Tráfego** e **Engajamento** no painel. Zero migration de schema.

### 📚 Documentação
- **`DOCUMENTACAO_COMPLETA.md` reescrita (982 linhas)**: documentação oficial completa e detalhada, estilo Omni_Gestor porém muito mais abrangente, cobrindo 22 seções (visão não-técnica, arquitetura, stack, inventário de diretórios, servidor, API completa, pipeline de ingestão, ClickHouse, interface, design system, auth/billing, alertas, retenção/LGPD, config, deploy Dokploy, testes, histórico, estado atual, **guia para IAs sem contexto**, troubleshooting e métricas reais). Sincronizada em `docs/DOCUMENTACAO_COMPLETA.md`.

### 📊 Métricas de Código
- **Total**: **29.088 linhas** de código em **370 arquivos-fonte** (`155` `.cs` · `177` `.tsx` · `34` `.ts` · `4` `.css`).
- **Templates ClickHouse**: `23` arquivos `.liquid` (592 linhas) · **Migrations**: `8` arquivos `.sql` (122 linhas).
- **Documentação**: `63` arquivos `.md` (9.117 linhas).

---

## [v2.9.0] - 05/12/2026

### 🛠️ Correções
- **Imagem Docker corrigida**: A imagem anterior (`2.8.9`) foi buildada com `--target server` (que não define ENTRYPOINT e herda `CMD ["/bin/bash"]`), fazendo o container sair imediatamente e entrar em restart loop (502 Bad Gateway). Agora a imagem é buildada com `--target final`, que define `ENTRYPOINT ["dotnet", "Aptabase.dll"]`.
- **ClickHouse Migration Runner**: Corrigido filtro de arquivos para executar estritamente scripts `*.sql`, impedindo que arquivos de configuração `.xml` (como `disable_system_logs.xml`) fossem interpretados incorretamente como SQL pelo Dapper.
- **Economia de 3.5GB preservada**: `disable_system_logs.xml` continua aplicado pelo Docker Compose em `/etc/clickhouse-server/config.d/`.

### 📊 Métricas de Código
- **Total**: **28.485 linhas** de código em **366 arquivos-fonte** (`155` `.cs` · `173` `.tsx` · `33` `.ts` · `5` `.css`).

---

## [v2.8.9] - 05/12/2026

### 🛠️ Correções
- **ClickHouse Migration Runner**: Corrigido filtro de arquivos para executar estritamente scripts `*.sql`, impedindo que arquivos de configuração `.xml` (como `disable_system_logs.xml`) fossem interpretados incorretamente como SQL pelo Dapper (evitando o crash 502 Bad Gateway no boot).

### 📊 Métricas de Código
- **Total**: **28.485 linhas** de código em **366 arquivos-fonte** (`155` `.cs` · `173` `.tsx` · `33` `.ts` · `5` `.css`).

---

## [v2.8.7] - 04/12/2026

### 🛠️ Correções
- **Métricas de Dispositivos honestas**: novo endpoint `/_stats/top-devices-detailed` + `top_devices__v2.liquid` mostram, por modelo normalizado, **Dispositivos**, **Sessões** e **Eventos** em colunas separadas. O card deixa de exibir sessões sob o rótulo "Dispositivos".
- **Filtro por dispositivo funcional**: `deviceModel` passou a ser lido por `TopNDataContainer`, `KeyMetrics`, `MainChartWidget`, `useTopEventPropsQuery` e `useTopEventsQuery`; chip de filtro adicionado em `CurrentFilters`.
- **Normalização de modelo** no agrupamento (`top_n__v2`), evitando duplicatas como "Motorola moto g35 5G" e "Motorola - Moto G35 5G".
- **Removida a métrica fabricada "Novos Usuários"** (era `Math.round(users * 0.4)`) do card e do gráfico.
- **`CloneToPreviousInterval`** agora preserva `DeviceModel` no período anterior.
- **`top_props__v2`**: mantida a agregação combinada de `string_props`/`numeric_props`, com filtro de `device_model` normalizado e `LIMIT` de proteção (5000 grupos).
- **`top_n__v2`**: `LIMIT 100` + `max_bytes_before_external_group_by` para limitar memória em grupos de alta cardinalidade.
- **`key_metrics__v2`**: corrigido denominador de “Usuários Diários” para `dias + 1` (antes, intervalos de N dias dividiam por N-1 e inflavam a média).
- **`sessions_live_v1`** recriada com `device_model`.

### 🔔 Alertas Globais
- Migration `0019_AddGlobalAlertSettings`: tabela singleton `platform_alert_settings` + coluna `app_alert_settings.use_global`.
- Endpoints `GET/PUT /api/alerts/global` e testes de WhatsGo/Telegram; a configuração global vale para todos os aplicativos e cada app pode optar por configuração própria. Apps com configuração já existente permanecem usando a própria (`use_global = false` por padrão), evitando desligar alertas ao migrar. Apenas o proprietário da instância acessa esses endpoints.
- `AlertBackgroundService` resolve global → override por app em uma única consulta (LEFT JOIN), sem N consultas por ciclo.
- UI: aba "Alertas Globais" e switch "Usar configuração global" em "Alertas e Notificações".
- `AlertSender` centraliza o transporte WhatsGo/Telegram (sem duplicação entre serviço e controllers).
- **Segurança**: credenciais de alerta (globais e por app) agora só podem ser lidas/alteradas pelo proprietário do app/instância; usuários com compartilhamento somente leitura recebem `403` (antes podiam ler e sobrescrever tokens).
- **Dependência**: pin de `System.Security.Cryptography.Pkcs` em `10.0.15` para eliminar os avisos NU1902/NU1903 (GHSA-2fmv-rv2c-59x7 e GHSA-846f-f764-76mx) vindos da versão transitiva `10.0.0`.

### 🧩 Identidade de Dispositivos (`install_id`)
- **Contrato novo `install_id`**: resolvido na borda e persistido na coluna física `events.install_id` (migration `0008`), em vez de `JSONExtractString` sobre `string_props` em cada consulta. A cascata é `install_id` → `Código do Dispositivo` → `device_id`/`DeviceId` → `user_id`, mantendo compatibilidade com eventos históricos.
- **Clientes atualizados**: PlayMax v7 (Java), Max Vision (Kotlin), PlayMax Native (Kotlin) e PlayMax Linux (Node.js) passam a enviar `install_id` estável (Android ID / machine-id com hash); Pay_Hub servidor envia o `install_id` do host. `session_id` continua sendo por sessão.
- **Correções de contrato nos clientes**: Max Vision e PlayMax Native passaram a enviar `systemProps` (antes `systemProperties`), `appBuildNumber` como string e `timestamp` ISO-8601 (antes epoch em milissegundos), fazendo os eventos voltarem a ser aceitos e indexados corretamente.

### 🗓️ Retenção
- Retenção padrão de **90 dias** (`EVENTS_RETENTION_DAYS`, configurável), aplicada na TTL das linhas e das tabelas `events`/`error_events` na inicialização.

### 📊 Métricas de Código
- **Total**: **28.482 linhas** de código em **366 arquivos-fonte** (`155` `.cs` · `173` `.tsx` · `33` `.ts` · `5` `.css`).

---

## [v2.8.6] - 28/11/2026

### 🛠️ Correções
- **Restauração dos Dados nos Cards de transmissão & Esportes (`api.ts` / `useAnalyticsQueries.ts`)**:
  - Corrigida a serialização de parâmetros `undefined` e `null` em `api.get()` (`src/webapp/fns/api.ts`), impedindo que `new URLSearchParams()` enviasse `eventName=undefined` na query de `/_stats/top-props` (o que fazia o ClickHouse filtrar `AND event_name = 'undefined'` e zerar `Top Filmes, Séries & TV` e `Top Campeonatos & Jogos ao Vivo`).
  - Omitido o parâmetro `eventName` em `useTopEventPropsQuery` quando vazio.

### 📊 Métricas de Código
- **Total**: **27.399 linhas** de código em **358 arquivos-fonte** (`149` `.cs` · `171` `.tsx` · `35` `.ts` · `3` `.css`).

---

## [v2.8.5] - 28/11/2026

### ⚡ Otimizações de Performance e Carregamento
- **Unificação de `queryKey` no TanStack Query (`useAnalyticsQueries.ts`)**:
  - Criados hooks compartilhados `useTopEventPropsQuery` e `useTopEventsQuery` para que `DashboardPage`, `SportsWidget`, `VodMediaWidget`, `TopEventProps` e `EventWidget` (`TopNDataContainer`) compartilhem exatamente o mesmo cache e deduplicação em voo, eliminando consultas repetidas ao ClickHouse na abertura do painel.
  - Unificadas as `queryKey` de tempo real (`["live-geo", ...]` e `["live-sessions", ...]`) no `RealtimeGaugeCard.tsx` com `LiveViewPage` e `RecentSessionsList`.
- **Preload de Chunks em Idle (`ConsoleLayout.tsx`)**:
  - Implementado pré-carregamento em segundo plano (`requestIdleCallback` com fallback) dos chunks `DashboardPage` e `chart.js` logo após a autenticação, eliminando o *waterfall* de rede na transição para o painel.
- **Cache Curto em Memória no servidor (`StatsController.cs`)**:
  - Adicionado cache `IMemoryCache` de 20 segundos (`GetOrCreateCachedAsync`) nos endpoints `/_stats/top-props`, `/_stats/top-*` (`TopN`) e `/_stats/metrics` (`KeyMetrics`), reduzindo drasticamente a carga de `top_props__v2`, `top_n__v2` e `key_metrics__v2` no ClickHouse ao alternar entre aplicativos ou recarregar o painel.

### 📊 Métricas de Código
- **Total**: **27.391 linhas** de código em **358 arquivos-fonte** (`149` `.cs` · `171` `.tsx` · `35` `.ts` · `3` `.css`).

---

## [v2.8.4] - 2026-11-24

### 🛠️ Correções
- **Eliminação de Duplicação entre `Canais de Jogos`, `Partidas` e `Top Canais`**:
  - Removida a inclusão de títulos de partidas ao vivo (`HH:MM - Time A x Time B`) da aba **Canais de Jogos** no `sports-classifier.ts`, mantendo-os exclusivamente na aba **Partidas**.
  - Adicionado filtro `!isSportsChannel(...)` no `VodMediaWidget.tsx` (**Top Canais**) para evitar que canais esportivos (`Premiere`, `SporTV`, `ESPN`, etc.) apareçam duplicados nos dois cards simultaneamente.

---

## [v2.8.3] - 2026-11-24

### 🚀 Novidades e Melhorias
- **Classificação Automática de Esportes, Campeonatos e Jogos ao Vivo (`sports-classifier.ts`)**:
  - Adicionado classificador inteligente no interface para detectar automaticamente partidas ao vivo (`HH:MM - Time A x Time B`), jogos de vôlei/Superliga/VNL, campeonatos (`Brasileirão`, `Libertadores`, `Copa do Brasil`, `Champions League`, `NBA`, `UFC`, etc.) e canais esportivos dedicados (`Premiere`, `SporTV`, `ESPN`, `CazéTV`, `Combate`, `TNT Sports`, etc.) a partir da propriedade genérica `"Canal"`.
  - Funciona retroativamente com dados existentes no ClickHouse e para todos os players (Play Max, IBO Player Pro, IBO One, etc.) sem exigir alterações nos aplicativos clientes.
- **Separação Limpa no `VodMediaWidget` (`Top Canais`)**:
  - Exclusão automática de títulos de partidas ao vivo da aba **Top Canais**, mantendo-os centralizados no card **Top Campeonatos & Jogos ao Vivo**.
- **Elevação de Versão**:
  - Atualização do painel e assets SPA para a versão `v2.8.3`.

---

## [v2.8.2] - 2026-11-08

### 🛠️ Correções e Melhorias
- **Isolamento de Canais de Jogos no SportsWidget**:
  - Remoção de filtros genéricos (`canal`, `nome do canal`, `📺 canal`) da aba de canais de transmissão esportiva, restringindo a chaves estritamente ligadas a partidas (`canal transmissão`, `canal de jogo`, `canal do jogo`).
  - Evita repetição e poluição visual de canais de TV normais (Globo, etc.) no card de esportes, mantendo-os centralizados no card dedicado de Mídia VOD & TV.
- **Suporte Automático a transmissão no Max Vision**:
  - Inclusão do app **Max Vision** (`max vision` e `maxvision`) na lista nativa de detecção de players de transmissão no painel (`hasSportsTelemetry`).
- **Elevação de Versão**:
  - Atualização do painel e assets SPA para a versão `v2.8.2`.

---

## [v2.8.1] - 2026-10-31

### 🛠️ Correções
- **Liberação de Embutimento em Iframes (RicardHub)**:
  - Remoção do cabeçalho `X-Frame-Options: DENY` em `src/Program.cs` na resposta de fallback da SPA de produção.
  - Atualização da política `Content-Security-Policy` adicionando a diretiva `frame-ancestors 'self' https://hub.ricardtech.top http://hub.ricardtech.top https://*.ricardtech.top;`.
  - Permite visualização e navegação fluida da telemetria diretamente nas abas operacionais do **Ricard Hub**.

---

## [v2.8.0] - 2026-10-14

### 🚀 Novidades e Melhorias

- **Sincronização com o Upstream Oficial (`aptabase/aptabase`)**:
  - **Proteção contra estouro de conexões no PostgreSQL**:
    - Implementação de concorrência com *Single-Flight Lookup* no cache de App-Keys (`IngestionCache`), evitando que centenas de requisições concorrentes esgotem os slots de conexão do PostgreSQL (erro 53300).
    - Controle de concorrência no hash de usuários diários (`DailyUserHasher`) usando `SemaphoreSlim` e comando atômico de upsert `ON CONFLICT DO UPDATE RETURNING` com falha rápida em caso de instabilidade do banco.
  - **Rejeição rápida em memória (`ResolveAppKeyAttribute`)**:
    - Validação de chaves de apps antes da leitura ou desserialização de corpos JSON, poupando CPU e alocação de memória no servidor contra requisições inválidas ou apps bloqueados.
  - **Mitigação de loop infinito de SDKs**:
    - Retorno de status `200 OK` estruturado em JSON para lotes rejeitados nos endpoints de eventos (`/api/v0/event` e `/api/v0/events`), instruindo SDKs como Unity a limparem a fila de retentativas em vez de gerarem loops infinitos de tráfego.
  - **Hardening de métricas e limites de logs (`RejectionStats`)**:
    - Agregação periódica em janelas de 60 segundos com cotas estritas de fontes e truncamento de identificadores para prevenir exaustão de memória ou bloqueio de threads de console.
  - **Preservação de filtros na navegação**:
    - Ao abrir as sessões de usuários, os filtros aplicados na barra de URL são devidamente preservados.

- **Detecção Inteligente e Estrita de Telemetria de transmissão**:
  - **Eliminação de contaminação cruzada**: Corrigido bug de persistência em `localStorage` que fazia com que aplicativos de sites, APIs ou sistemas gerais (ex: CDN Proxy, Omni Gestor, Pay Hub e Loja de Aplicativos) fossem incorretamente marcados como apps de transmissão.
  - **Critérios estritos de mídia**: Remoção de palavras genéricas soltas (`canal`, `jogo`, `reprodução`). Os widgets de *Top Filmes, Séries & TV* e *Top Campeonatos & Jogos ao Vivo* agora são exibidos exclusivamente quando há propriedades e eventos de transmissão reais ou quando o app é um player de mídia/transmissão reconhecido (como o Play Max).
  - Adicionados aliases de identificação no widget de canais de transmissão (`canal`, `nome do canal`, `📺 canal`).

- **Tooling e Qualidade de Código**:
  - Integração oficial do **Biome** (`biome.json`) com scripts rápidos de formatação e verificação estática (`bun run format` e `bun run lint`).

---

## [v2.7.0] - 2026-09-20

### 🚀 Melhorias
- Consolidação estrita de séries por nome principal e remoção de episódios avulsos no widget de VOD.
- Refinamento de rankings e filtros de telemetria de mídia.

---

## [v2.6.0] - 2026-09-20

### 🚀 Melhorias
- Otimização do build Docker com `BUILDPLATFORM` para compilação multi-arquitetura.
- Isolamento estrito de canais esportivos e suporte expandido a séries e episódios.

---

## [v2.5.0] - 2026-09-18

### 🚀 Melhorias
- Persistência e detecção de telemetria para cards de transmissão.

## [v2.9.6] - 05/12/2026

### ✨ Adicionado / Reformulado
- **Frontend 1:1 Appwrite Console (v2.9.6)**: Interface completa reestruturada para espelhar rigorosamente o design system do Appwrite Console (Topbar unificada, seletor de projeto no topo, menu lateral reorganizado com Observabilidade).
- **Novas Seções no Menu Lateral (Observe)**: Adicionados módulos dedicados para **Analytics** (Painel de telemetria com cards reais), **Activity** (Trilha de auditoria com dados de sessões), **Usage** (Uso de API com abas Requests/Bandwidth/Compute/Realtime/Webhooks) e **Monitors** (Monitores HTTP com status em tempo real e alertas).
- **100% em Português do Brasil**: Todas as labels, títulos, descrições e mensagens traduzidas para PT-BR, incluindo "Início", "Analytics", "Activity", "Usage", "Monitores", "Configurações" e todos os textos de interface.
- **Dados 100% Reais do Backend**: Todas as páginas conectadas aos endpoints do backend .NET (.NET Core / ClickHouse/Postgres) - zero mock data. Métricas vindas de `/api/_stats/*`, `/api/monitors`, lista de apps do banco srv01br.
- **Seletor de Aplicativos "Ricard Tech" no Topo**: Dropdown no topo da interface listando todos os aplicativos cadastrados no banco de dados (Play Max, CDN Proxy, Omni Gestor e outros), filtrando o dashboard por app selecionado.
- **Versionamento Corrigido**: Regra de versão semanticamente correta - ao chegar em `.9`, incrementar minor e zerar patch (2.9.6 não usa `.10`).

### 📊 Métricas de Código
- **Total**: **28.842 linhas** de código em **367 arquivos-fonte** (`156` `.cs` · `173` `.tsx` · `36` `.ts` · `5` `.css`).
> *Metricas atualizadas para v2.9.6 inclusao do MonitorBackgroundService e correções de schema, totalizando 6 linhas adicionais e 1 arquivo novo comparado ao registro anterior.*

---

## [v2.9.7] - 06/12/2026

### 🐛 Correções de Bugs e Estabilidade
- **Correção de Biblioteca Kerberos**: Resolução do erro `libgssapi_krb5.so.2: cannot open shared object file` - adicionada instalação de `krb5-user` e `libgssapi-krb5-2` no servidor Docker `srv01br` para garantir o funcionamento adequado dos monitores HTTP.
- **Correção do MonitorBackgroundService**: Ajuste do record `MonitorRow` para corresponder exatamente ao schema do banco de dados ClickHouse/Postgres, adicionando as colunas `IntervalSeconds`, `LastStatus`, `LastError`, `CreatedAt` e `UpdatedAt` que estavam faltando, resolvendo o erro `System.InvalidOperationException` na materialização Dapper.
- **Atualização da Documentação**: Atualização da `DOCUMENTATION_COMPLETA.md` com seção 10.4 sobre Script Tag vs SDK, e correções de rotinas de instruções para Vue e NuxtJS.
- **Atualização do CHANGELOG.md**: Correção das métricas de código e adição da seção de correções v2.9.7.
- **Atualização do README.md**: Sincronização com as novas versões e mudanças técnicas.

### 🐛 Problemas Resolvidos
- Erro de biblioteca faltante no servidor Docker que impedía o início adequado dos monitores HTTP.
- Incompatibilidade de schema no backend .NET que causava falha na inicialização do serviço de verificação de monitores.
- Documentação desatualizada não refletindo as correções técnicas mais recentes.

### 📊 Métricas de Código (Atualizadas)
- **Total**: **28.850 linhas** de código em **368 arquivos-fonte** (`157` `.cs` · `174` `.tsx` · `37` `.ts` · `5` `.css`).
> *Metricas finais após correções de MonitorRow e adição de novas rotinas de instrução.*

---

## [v2.8.8] - 04/12/2026

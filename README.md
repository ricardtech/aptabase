<div align="center">
  <a href="https://github.com/ricardtech/aptabase">
    <img src="https://aptabase.com/og.png" alt="Aptabase"/>
  </a>

  <h3 align="center">Aptabase (Tradução PT-BR - Ricard Tech)</h3>

  <p align="center">
    <strong>Aptabase v3.1.0</strong> — Telemetria e Analytics para Aplicativos e Websites.
    <br />
    Código Aberto. Focado em Privacidade. Leve e Simples.
    <br />
    <br />
    <a href="https://github.com/ricardtech/aptabase"><strong>Repositório Ricard Tech »</strong></a>
  </p>
</div>

# 📌 Sobre a Versão v3.1.0 (Migração Paralela Rust + Vue 3)

Esta versão adiciona a nova arquitetura paralela de alta eficiência em **`backend_rust/`** (`Axum` + `Tokio` + `SQLx` + ClickHouse HTTP + `maxminddb`) e **`frontend_vue/`** (`Vue 3` + `Pinia` + `Tailwind` + `Chart.js`), mantendo `src/` (.NET + React) preservado até a virada final em produção.

Esta é a versão mais completa do Aptabase, com layout inspirado no Appwrite Console em Português do Brasil, medição real de banda HTTP na API por aplicativo, Visão Global Unificada no `Início` (`/`) e `Análise` adaptativa separada para **APK/Mobile** e **Web/Sites**.

## 🛠️ Principais Mudanças

- **Medição Real de Banda na API (`BandwidthMiddleware` + PostgreSQL)**: Contabilização em memória com `Interlocked` + flush periódico para `app_bandwidth_hourly` (`0021_AddAppBandwidthHourly.cs`) e endpoint `GET /api/_stats/bandwidth` exibindo **Entrada (Inbound)**, **Saída (Outbound)** e **Principais consumidores**.
- **Visão Global Unificada (`Início` / `/`)**: Consolida todos os aplicativos sem selecionar nenhum app automaticamente (`Todos os Aplicativos`), exibindo Banda Total, Requisições/Eventos, Usuários diários, Sessões, Sessões ao vivo, gráfico de Banda vs Atividade e Top países.
- **Análise Adaptativa (APK/Mobile vs Web/Sites)**: Cards especializados por perfil do app (`Instalações & Versões do APK` + `Eventos & Telas` + widgets de Streaming para APKs; `Fontes de tráfego` + `Páginas & Eventos Web` + script tag completo em `WebInstallGuide.tsx` para Web).
- **Rotas & Seletor Unificados**: Todas as rotas `/:id/*` restauradas, `+ Adicionar app` movido para o rodapé do `AppSelector` e 18 ícones locais de frameworks em `/tools/`.
- **100% em Português do Brasil e Dados Reais**: Conectividade total ao ClickHouse e PostgreSQL sem dados simulados.

## 📦 Stack Tecnológica (v3.1.0)

- **Frontend (`frontend_vue/`)**: **Vue 3** (`<script setup>` + TypeScript + Pinia + Tailwind CSS + Chart.js), compilado com **Bun**
- **Backend (`backend_rust/`)**: **Rust** (`Axum` + `Tokio` + `SQLx` + ClickHouse HTTP + `maxminddb` mmap GeoIP + `Moka`)
- **Legado (`src/`, mantido até o cutover)**: .NET 10 + React 18
- **Banco de Dados**: ClickHouse (`events`, `error_events`, `sessions_live_v1`), PostgreSQL (`users`, `apps`, `monitors`, `app_alert_settings`, `platform_alert_settings`, `app_export_settings`, `app_bandwidth_hourly`)
- **Docker**: Multi-stage com `oven/bun:alpine` + `rust:alpine` → `alpine:3.21` (`Dockerfile.rust-vue`)

## 📊 Links Rápidos

<!-- ricardtech-metrics:start -->
<p align="center">
  <a href="https://github.com/alaxricardsilva/ricardtech-metrics">
    <img src="https://raw.githubusercontent.com/alaxricardsilva/ricardtech-metrics/main/charts/aptabase.svg" alt="Métricas do Repositório" />
  </a>
</p>

<p align="center">
  📊 <a href="https://github.com/alaxricardsilva/ricardtech-metrics"><strong>Repositório de Métricas (ricardtech-metrics)</strong></a>
  · <a href="https://github.com/ricardtech/aptabase"><strong>GitHub</strong></a>
  · <a href="https://gitlab.com/ricard-tech/aptabase"><strong>GitLab</strong></a>
  · <a href="https://git.ricardtech.top/RicardTech/Aptabase"><strong>Forgejo</strong></a>
</p>
<!-- ricardtech-metrics:end -->

<!-- ricardtech-metrics:start -->
<p align="center">
  <a href="https://github.com/alaxricardsilva/ricardtech-metrics">
    <img src="https://raw.githubusercontent.com/alaxricardsilva/ricardtech-metrics/main/charts/aptabase.svg" alt="Métricas do Repositório" />
  </a>
</p>

<p align="center">
  📊 <a href="https://github.com/alaxricardsilva/ricardtech-metrics"><strong>Repositório de Métricas (ricardtech-metrics)</strong></a>
  · <a href="https://github.com/ricardtech/aptabase"><strong>GitHub</strong></a>
  · <a href="https://gitlab.com/ricard-tech/aptabase"><strong>GitLab</strong></a>
  · <a href="https://git.ricardtech.top/RicardTech/Aptabase"><strong>Forgejo</strong></a>
</p>
<!-- ricardtech-metrics:end -->

O [Aptabase](https://github.com/ricardtech/aptabase) é uma alternativa open-source moderna ao Firebase Analytics e Google Analytics, especialmente desenvolvida para aplicativos Mobile (Android, iOS), Desktop e Web Apps.

📱 **Ampla lista de SDKs**: Compatível com as principais linguagens e frameworks do mercado: Kotlin/Android, Flutter, React Native, Swift, Electron, Tauri, Web (JavaScript/TypeScript), .NET MAUI e Unity.

😇 **Privacidade em Primeiro Lugar**: Coleta o mínimo necessário de dados de uso sem rastreadores invasivos ou identificadores pessoais, em total conformidade com a LGPD e GDPR.

🚀 **Simples e Leve**: Dashboard integrado, intuitivo e moderno com métricas essenciais em tempo real (usuários ativos, sessões, eventos personalizados, versões e erros).

💯 **Código Aberto**: 100% open-source com backend em .NET (ASP.NET Core), frontend em React/TypeScript e banco de dados ultrarrápido com PostgreSQL e ClickHouse.

---

## 🚀 Como Executar com Docker Compose (Self-Hosted)

Crie um arquivo `docker-compose.yml` e execute em seu servidor:

```yaml
services:
  aptabase_db:
    image: postgres:18-alpine
    restart: always
    volumes:
      - db-data:/var/lib/postgresql
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    networks:
      - aptabase-net
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 10s
      timeout: 5s
      retries: 5

  aptabase_events_db:
    image: clickhouse/clickhouse-server:23.8.16.16-alpine
    restart: always
    volumes:
      - events-db-data:/var/lib/clickhouse
      - ./etc/clickhouse/disable_system_logs.xml:/etc/clickhouse-server/config.d/disable_system_logs.xml:ro
    environment:
      CLICKHOUSE_USER: ${CLICKHOUSE_USER}
      CLICKHOUSE_PASSWORD: ${CLICKHOUSE_PASSWORD}
    networks:
      - aptabase-net
    ulimits:
      nofile:
        soft: 262144
        hard: 262144
    healthcheck:
      test: ["CMD-SHELL", "clickhouse-client --user ${CLICKHOUSE_USER} --password ${CLICKHOUSE_PASSWORD} --query 'SELECT 1' || exit 1"]
      interval: 10s
      timeout: 5s
      retries: 5

  aptabase:
    image: alaxricard/aptabase:3.0.2
    restart: always
    ports:
      - "127.0.0.1:8190:8080"
    environment:
      BASE_URL: https://${APTABASE_HOST}
      AUTH_SECRET: ${AUTH_SECRET}
      DATABASE_URL: Server=aptabase_db;Port=5432;User Id=${POSTGRES_USER};Password=${POSTGRES_PASSWORD};Database=${POSTGRES_DB}
      CLICKHOUSE_URL: Host=aptabase_events_db;Port=8123;Username=${CLICKHOUSE_USER};Password=${CLICKHOUSE_PASSWORD}
      EVENTS_RETENTION_DAYS: ${EVENTS_RETENTION_DAYS:-90}
    networks:
      - aptabase-net
    depends_on:
      aptabase_db:
        condition: service_healthy
      aptabase_events_db:
        condition: service_healthy

networks:
  aptabase-net:
    driver: bridge

volumes:
  db-data:
    driver: local
  events-db-data:
    driver: local
```

---

## 🗓️ Retenção de Dados

O fork mantém eventos brutos por **90 dias** por padrão (antes o código usava 5 anos para builds release).
O valor pode ser ajustado com a variável `EVENTS_RETENTION_DAYS`; o backend aplica o mesmo prazo na
coluna `ttl` de cada evento e na TTL da tabela ClickHouse (`events` e `error_events`) na inicialização.

---

## 📦 SDKs Disponíveis

- [Android (Kotlin / Java)](https://github.com/aptabase/aptabase-kotlin)
- [Flutter](https://github.com/aptabase/aptabase_flutter)
- [React Native](https://github.com/aptabase/aptabase-react-native)
- [Web Apps (JavaScript / TypeScript / React / Next.js)](https://github.com/aptabase/aptabase-js)
- [Swift (iOS / macOS)](https://github.com/aptabase/aptabase-swift)
- [Tauri](https://github.com/aptabase/tauri-plugin-aptabase)
- [Electron](https://github.com/aptabase/aptabase-electron)
- [.NET MAUI](https://github.com/aptabase/aptabase-maui)
- [Unity Engine](https://github.com/aptabase/aptabase-unity)

---

## 📄 Licença

O Aptabase é disponibilizado sob a licença [AGPLv3](./LICENSE). Os SDKs clientes utilizam a licença MIT.

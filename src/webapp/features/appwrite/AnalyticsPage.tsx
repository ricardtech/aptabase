import { useMemo, useState } from 'react';
import { Calendar, ChevronDown, Eye, ArrowUpRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useApps, useCurrentApp } from '@features/apps';
import { getAppCategory } from '@features/apps/app-categories';
import { LazyLoad } from '@components/LazyLoad';
import { useTopEventPropsQuery, useTopEventsQuery } from '../analytics/useAnalyticsQueries';
import { SportsWidget } from '../analytics/dashboard/SportsWidget';
import { VodMediaWidget } from '../analytics/dashboard/VodMediaWidget';
import { hasStreamingTelemetry } from '../analytics/dashboard/sports-classifier';
import { AppAnalyticsPanels, type BandwidthSummary } from './AppAnalyticsPanels';
import { formatBytes, formatCompact, formatCountry, formatDuration } from './format';

/* ------------------------------------------------------------------ */
/* Tipos da API (o backend serializa em camelCase)                     */
/* ------------------------------------------------------------------ */

type KeyMetricsRow = {
  dailyUsers?: number;
  sessions?: number;
  events?: number;
  durationSeconds?: number;
  // Compatibilidade com respostas em PascalCase
  DailyUsers?: number;
  Sessions?: number;
  Events?: number;
  DurationSeconds?: number;
};

type KeyMetrics = {
  current?: KeyMetricsRow | null;
  previous?: KeyMetricsRow | null;
};

type PeriodicRow = {
  period: string;
  users?: number;
  sessions?: number;
  events?: number;
  Users?: number;
  Sessions?: number;
  Events?: number;
};

type TopItem = { name?: string; Name?: string; value?: number; Value?: number };

type Period = '24h' | '7d' | '30d' | 'all';

const PERIOD_LABEL: Record<Period, string> = {
  '24h': 'Últimas 24 horas',
  '7d': 'Últimos 7 dias',
  '30d': 'Últimos 30 dias',
  all: 'Todo o período',
};

/** Monta os parâmetros de data/granularidade usados pelos endpoints de stats. */
function buildPeriodParams(period: Period): { startDate?: string; endDate?: string; granularity: string } {
  const now = new Date();
  const granularity = period === '24h' ? 'Hour' : 'Day';

  if (period === 'all') return { granularity };

  const hours: Record<Exclude<Period, 'all'>, number> = {
    '24h': 24,
    '7d': 24 * 7,
    '30d': 24 * 30,
  };

  const start = new Date(now.getTime() - hours[period] * 60 * 60 * 1000);
  return { startDate: start.toISOString(), endDate: now.toISOString(), granularity };
}

function formatPeriodLabel(value: string, period: Period): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  if (period === '24h') {
    return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

/** Variação percentual entre o período atual e o anterior. */
function delta(current: number, previous?: number): { label: string; positive: boolean | null } {
  if (previous === undefined || previous === null || previous === 0) {
    return { label: current > 0 ? 'novo' : '—', positive: current > 0 ? true : null };
  }

  const change = ((current - previous) / previous) * 100;
  const positive = change >= 0;
  return {
    label: `${positive ? '+' : ''}${change.toFixed(1).replace('.', ',')}%`,
    positive,
  };
}

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */

function readMetricRow(row?: KeyMetricsRow | null) {
  return {
    dailyUsers: Number(row?.dailyUsers ?? row?.DailyUsers ?? 0),
    sessions: Number(row?.sessions ?? row?.Sessions ?? 0),
    events: Number(row?.events ?? row?.Events ?? 0),
    durationSeconds: Number(row?.durationSeconds ?? row?.DurationSeconds ?? 0),
  };
}

function buildStatsQuery(appId: string, params: { startDate?: string; endDate?: string }) {
  const q = new URLSearchParams();
  q.set('appId', appId);
  if (params.startDate) q.set('startDate', params.startDate);
  if (params.endDate) q.set('endDate', params.endDate);
  return q.toString();
}

export function AnalyticsPage() {
  const { apps } = useApps();
  const currentApp = useCurrentApp();
  const routeParams = useParams();
  const isGlobalView = !routeParams.id && !routeParams.appId;

  const [period, setPeriod] = useState<Period>('24h');
  const [chartTab, setChartTab] = useState<'bandwidth' | 'activity'>('bandwidth');

  const { data: sportsPropsList } = useTopEventPropsQuery(currentApp?.id ?? '');
  const { data: topEventsList } = useTopEventsQuery(currentApp?.id ?? '');

  const showStreamingWidgets = useMemo(
    () => !!currentApp?.id && hasStreamingTelemetry(currentApp.name, sportsPropsList, topEventsList),
    [currentApp?.id, currentApp?.name, sportsPropsList, topEventsList],
  );

  const params = buildPeriodParams(period);
  const targetAppIds = useMemo(
    () => (currentApp?.id ? [currentApp.id] : isGlobalView ? apps.map((a) => a.id) : []),
    [currentApp?.id, isGlobalView, apps],
  );

  const { data: aggregatedMetrics, isLoading: loadingMetrics } = useQuery({
    queryKey: ['key-metrics-unified', targetAppIds, period],
    queryFn: async () => {
      const results = await Promise.all(
        targetAppIds.map(async (id) => {
          const qs = buildStatsQuery(id, params);
          const response = await fetch(`/api/_stats/metrics?${qs}`);
          if (!response.ok) return { id, data: null as KeyMetrics | null };
          return { id, data: (await response.json()) as KeyMetrics };
        }),
      );

      let dailyUsers = 0;
      let sessions = 0;
      let events = 0;
      let weightedDuration = 0;
      let prevDailyUsers = 0;
      let prevSessions = 0;
      let prevEvents = 0;
      let prevWeightedDuration = 0;
      let hasPrevious = false;

      const perApp: { id: string; events: number; sessions: number; dailyUsers: number }[] = [];

      for (const item of results) {
        const cur = readMetricRow(item.data?.current);
        dailyUsers += cur.dailyUsers;
        sessions += cur.sessions;
        events += cur.events;
        weightedDuration += cur.durationSeconds * Math.max(cur.sessions, 1);

        if (cur.events > 0 || cur.sessions > 0 || cur.dailyUsers > 0) {
          perApp.push({
            id: item.id,
            events: cur.events,
            sessions: cur.sessions,
            dailyUsers: cur.dailyUsers,
          });
        }

        if (item.data?.previous) {
          hasPrevious = true;
          const prev = readMetricRow(item.data.previous);
          prevDailyUsers += prev.dailyUsers;
          prevSessions += prev.sessions;
          prevEvents += prev.events;
          prevWeightedDuration += prev.durationSeconds * Math.max(prev.sessions, 1);
        }
      }

      const totalWeight = results.reduce((acc, item) => {
        const cur = readMetricRow(item.data?.current);
        return acc + (cur.sessions > 0 ? cur.sessions : cur.events > 0 ? 1 : 0);
      }, 0);
      const prevWeight = results.reduce((acc, item) => {
        const prev = readMetricRow(item.data?.previous);
        return acc + (prev.sessions > 0 ? prev.sessions : prev.events > 0 ? 1 : 0);
      }, 0);

      return {
        current: {
          dailyUsers,
          sessions,
          events,
          durationSeconds: totalWeight > 0 ? weightedDuration / totalWeight : 0,
        },
        previous: hasPrevious
          ? {
              dailyUsers: prevDailyUsers,
              sessions: prevSessions,
              events: prevEvents,
              durationSeconds: prevWeight > 0 ? prevWeightedDuration / prevWeight : 0,
            }
          : undefined,
        perApp: perApp.sort((a, b) => b.events - a.events),
      };
    },
    enabled: targetAppIds.length > 0,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const { data: periodic, isLoading: loadingPeriodic } = useQuery<
    { period: string; users: number; sessions: number; events: number }[]
  >({
    queryKey: ['periodic-unified', targetAppIds, period],
    queryFn: async () => {
      const merged = new Map<string, { period: string; users: number; sessions: number; events: number }>();
      const allLists = await Promise.all(
        targetAppIds.map(async (id) => {
          const qs = buildStatsQuery(id, params);
          const response = await fetch(`/api/_stats/periodic?${qs}&granularity=${params.granularity}`);
          if (!response.ok) return [] as PeriodicRow[];
          const rows = await response.json();
          return Array.isArray(rows) ? (rows as PeriodicRow[]) : [];
        }),
      );

      for (const rows of allLists) {
        for (const row of rows) {
          const existing = merged.get(row.period) ?? { period: row.period, users: 0, sessions: 0, events: 0 };
          existing.users += Number(row.users ?? row.Users ?? 0);
          existing.sessions += Number(row.sessions ?? row.Sessions ?? 0);
          existing.events += Number(row.events ?? row.Events ?? 0);
          merged.set(row.period, existing);
        }
      }

      return Array.from(merged.values()).sort(
        (a, b) => new Date(a.period).getTime() - new Date(b.period).getTime(),
      );
    },
    enabled: targetAppIds.length > 0,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const { data: topCountries } = useQuery<{ name: string; value: number }[]>({
    queryKey: ['top-countries-unified', targetAppIds, period],
    queryFn: async () => {
      const merged = new Map<string, number>();
      const allLists = await Promise.all(
        targetAppIds.map(async (id) => {
          const qs = buildStatsQuery(id, params);
          const response = await fetch(`/api/_stats/top-countries?${qs}`);
          if (!response.ok) return [] as TopItem[];
          const rows = await response.json();
          return Array.isArray(rows) ? (rows as TopItem[]) : [];
        }),
      );

      for (const rows of allLists) {
        for (const item of rows) {
          const name = String(item.name ?? item.Name ?? '—');
          const value = Number(item.value ?? item.Value ?? 0);
          merged.set(name, (merged.get(name) ?? 0) + value);
        }
      }

      return Array.from(merged.entries())
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6);
    },
    enabled: targetAppIds.length > 0,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const { data: liveSessionsCount } = useQuery<number>({
    queryKey: ['live-sessions-count-unified', targetAppIds],
    queryFn: async () => {
      const counts = await Promise.all(
        targetAppIds.map(async (id) => {
          const response = await fetch(`/api/_stats/live-sessions?appId=${id}`);
          if (!response.ok) return 0;
          const rows = await response.json();
          return Array.isArray(rows) ? rows.length : 0;
        }),
      );
      return counts.reduce((sum, n) => sum + n, 0);
    },
    enabled: targetAppIds.length > 0,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const { data: bandwidth } = useQuery<BandwidthSummary | null>({
    queryKey: ['bandwidth-summary', currentApp?.id ?? 'global', period],
    queryFn: async () => {
      const q = new URLSearchParams();
      if (currentApp?.id) q.set('appId', currentApp.id);
      if (params.startDate) q.set('startDate', params.startDate);
      if (params.endDate) q.set('endDate', params.endDate);
      const response = await fetch(`/api/_stats/bandwidth?${q.toString()}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: isGlobalView || !!currentApp?.id,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  if (!isGlobalView && !currentApp?.id) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-[#9ca3af]">Aplicativo não encontrado.</p>
      </div>
    );
  }

  const metrics = aggregatedMetrics?.current ?? {
    dailyUsers: 0,
    sessions: 0,
    events: 0,
    durationSeconds: 0,
  };
  const previousMetrics = aggregatedMetrics?.previous;
  const series = periodic ?? [];
  const countries = topCountries ?? [];
  const maxCountryValue = countries.reduce((max, item) => Math.max(max, item.value), 0) || 1;
  const topApps = (aggregatedMetrics?.perApp ?? [])
    .map((item) => ({
      ...item,
      app: apps.find((a) => a.id === item.id),
    }))
    .filter((item): item is typeof item & { app: NonNullable<typeof item.app> } => !!item.app)
    .slice(0, 6);
  const maxAppEvents = topApps.reduce((max, item) => Math.max(max, item.events), 0) || 1;

  const isMobileApp = currentApp ? getAppCategory(currentApp) === 'android' : false;
  const totalBandwidthBytes = (bandwidth?.totalInboundBytes ?? 0) + (bandwidth?.totalOutboundBytes ?? 0);
  const topBandwidthApps = (bandwidth?.topApps ?? []).slice(0, 6);
  const maxBandwidthBytes = topBandwidthApps.reduce(
    (max, item) => Math.max(max, item.inboundBytes + item.outboundBytes),
    0,
  ) || 1;
  const bandwidthSeries = (bandwidth?.series ?? []).map((row) => ({
    period: row.period,
    users: row.requestsCount,
    sessions: row.inboundBytes,
    events: row.outboundBytes,
  }));

  const kpis = isGlobalView
    ? [
        {
          label: 'Banda Total (API)',
          value: formatBytes(totalBandwidthBytes),
          change: { label: `${formatCompact(bandwidth?.totalRequests ?? 0)} reqs`, positive: null as boolean | null },
        },
        {
          label: 'Requisições / Eventos',
          value: formatCompact(metrics.events),
          change: delta(metrics.events, previousMetrics?.events),
        },
        {
          label: 'Usuários diários',
          value: formatCompact(metrics.dailyUsers),
          change: delta(metrics.dailyUsers, previousMetrics?.dailyUsers),
        },
        {
          label: 'Sessões',
          value: formatCompact(metrics.sessions),
          change: delta(metrics.sessions, previousMetrics?.sessions),
        },
        {
          label: 'Sessões ao vivo',
          value: formatCompact(liveSessionsCount ?? 0),
          change: { label: 'agora', positive: null as boolean | null },
        },
      ]
    : [
        {
          label: isMobileApp ? 'Usuários ativos' : 'Visitantes únicos',
          value: formatCompact(metrics.dailyUsers),
          change: delta(metrics.dailyUsers, previousMetrics?.dailyUsers),
        },
        {
          label: isMobileApp ? 'Sessões' : 'Visitas',
          value: formatCompact(metrics.sessions),
          change: delta(metrics.sessions, previousMetrics?.sessions),
        },
        {
          label: isMobileApp ? 'Eventos' : 'Pageviews / Eventos',
          value: formatCompact(metrics.events),
          change: delta(metrics.events, previousMetrics?.events),
        },
        {
          label: isMobileApp ? 'Duração da sessão' : 'Duração da visita',
          value: formatDuration(metrics.durationSeconds),
          change: delta(metrics.durationSeconds, previousMetrics?.durationSeconds),
        },
        {
          label: 'Sessões ao vivo',
          value: formatCompact(liveSessionsCount ?? 0),
          change: { label: 'agora', positive: null as boolean | null },
        },
      ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            {isGlobalView ? 'Visão geral unificada' : 'Visão geral'}
          </h1>
          <p className="text-sm text-[#9ca3af] mt-1">
            {isGlobalView
              ? `Consolidação em tempo real de ${apps.length} aplicativo${apps.length === 1 ? '' : 's'} e serviços.`
              : `Telemetria e engajamento de ${currentApp?.name}.`}
          </p>
        </div>

        <div className="flex items-center space-x-3 w-full md:w-auto">
          <div className="relative w-full md:w-auto">
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as Period)}
              aria-label="Período"
              className="w-full md:w-auto bg-[#0c0e15] border border-[#232736] text-white text-xs font-medium rounded-lg pl-9 pr-8 py-2.5 focus:outline-none focus:border-[#f02e65] appearance-none cursor-pointer"
            >
              {(Object.keys(PERIOD_LABEL) as Period[]).map((key) => (
                <option key={key} value={key}>
                  {PERIOD_LABEL[key]}
                </option>
              ))}
            </select>
            <Calendar className="absolute left-3 top-2.5 w-3.5 h-3.5 text-[#9ca3af] pointer-events-none" />
            <ChevronDown className="absolute right-2.5 top-2.5 w-3.5 h-3.5 text-[#9ca3af] pointer-events-none" />
          </div>
        </div>
      </div>

      {/* KPIs — 2 colunas no celular, 3 no tablet, 5 no desktop */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-px overflow-hidden rounded-2xl border border-[#1b1e29] bg-[#1b1e29]">
        {kpis.map((kpi, index) => (
          <div
            key={kpi.label}
            className={`bg-[#0c0e15] px-4 py-4 sm:px-5 ${
              index === kpis.length - 1 ? 'col-span-2 sm:col-span-1' : ''
            }`}
          >
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-xl font-bold text-white">
                {loadingMetrics ? '—' : kpi.value}
              </span>
              <span
                className={`text-[11px] font-semibold ${
                  kpi.change.positive === null
                    ? 'text-[#6b7280]'
                    : kpi.change.positive
                      ? 'text-[#4ade80]'
                      : 'text-[#f02e65]'
                }`}
              >
                {kpi.change.label}
              </span>
            </div>
            <span className="mt-1 block text-xs text-[#9ca3af]">{kpi.label}</span>
          </div>
        ))}
      </div>

      {/* Gráfico + Top consumidores */}
      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] grid grid-cols-1 lg:grid-cols-3">
        <div className="lg:col-span-2 p-4 sm:p-6 border-b lg:border-b-0 lg:border-r border-[#1b1e29]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center space-x-3">
              <h2 className="text-sm font-semibold text-white">
                {isGlobalView && chartTab === 'bandwidth' ? 'Banda ao longo do tempo' : 'Atividade ao longo do tempo'}
              </h2>
              {isGlobalView && (
                <div className="flex items-center space-x-1 bg-[#151721] rounded-lg p-0.5 text-[11px]">
                  {(['bandwidth', 'activity'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setChartTab(tab)}
                      className={`px-2 py-0.5 rounded-md transition ${
                        chartTab === tab ? 'bg-[#232736] text-white font-medium' : 'text-[#9ca3af] hover:text-white'
                      }`}
                    >
                      {tab === 'bandwidth' ? 'Banda' : 'Atividade'}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center space-x-4 text-[11px] text-[#9ca3af]">
              <span className="flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-[#4ade80]" />
                <span>{isGlobalView && chartTab === 'bandwidth' ? 'Entrada' : 'Sessões'}</span>
              </span>
              <span className="flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-[#f02e65]" />
                <span>{isGlobalView && chartTab === 'bandwidth' ? 'Saída' : 'Eventos'}</span>
              </span>
            </div>
          </div>

          {isGlobalView && chartTab === 'bandwidth' ? (
            bandwidthSeries.length === 0 ? (
              <div className="h-48 sm:h-64 flex items-center justify-center px-4 text-center text-xs text-[#6b7280]">
                Aguardando tráfego de API para exibir o consumo de banda por hora.
              </div>
            ) : (
              <ActivityChart data={bandwidthSeries} period={period} formatValue={formatBytes} mode="bandwidth" />
            )
          ) : loadingPeriodic ? (
            <div className="h-48 sm:h-64 flex items-center justify-center text-xs text-[#6b7280]">
              Carregando série temporal...
            </div>
          ) : series.length === 0 ? (
            <div className="h-48 sm:h-64 flex items-center justify-center px-4 text-center text-xs text-[#6b7280]">
              Nenhum evento no período selecionado.
            </div>
          ) : (
            <ActivityChart data={series} period={period} />
          )}

          <p className="mt-3 text-[11px] text-[#6b7280]">
            {isGlobalView
              ? 'Dados consolidados em tempo real de todos os aplicativos e requisições da API.'
              : 'Dados agregados a partir dos eventos recebidos neste aplicativo.'}
          </p>
        </div>

        <div className="p-4 sm:p-6">
          {isGlobalView ? (
            <>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-white">
                  {topBandwidthApps.length > 0 ? 'Principais consumidores (Banda)' : 'Consumo por aplicativo'}
                </h2>
                <span className="text-[11px] text-[#6b7280]">
                  {topBandwidthApps.length > 0 ? 'Entrada + Saída' : 'Eventos'}
                </span>
              </div>

              {topBandwidthApps.length > 0 ? (
                <ul className="space-y-2">
                  {topBandwidthApps.map((item) => {
                    const total = item.inboundBytes + item.outboundBytes;
                    return (
                      <li key={item.appId}>
                        <Link
                          to={`/${item.appId}/`}
                          className="flex items-center justify-between bg-[#151721] hover:bg-[#1a1d2a] rounded-lg px-3 py-2 transition"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="block text-xs text-white truncate">{item.appName}</span>
                            <span
                              className="block h-1 rounded-full bg-[#f02e65]/70 mt-1.5"
                              style={{ width: `${Math.max(6, (total / maxBandwidthBytes) * 100)}%` }}
                            />
                          </div>
                          <span className="text-[11px] text-[#9ca3af] ml-3 shrink-0">
                            {formatBytes(total)}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : topApps.length === 0 ? (
                <p className="text-xs text-[#6b7280]">Nenhum evento registrado no período.</p>
              ) : (
                <ul className="space-y-2">
                  {topApps.map((item) => (
                    <li key={item.id}>
                      <Link
                        to={`/${item.id}/`}
                        className="flex items-center justify-between bg-[#151721] hover:bg-[#1a1d2a] rounded-lg px-3 py-2 transition"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="block text-xs text-white truncate">{item.app.name}</span>
                          <span
                            className="block h-1 rounded-full bg-[#f02e65]/70 mt-1.5"
                            style={{ width: `${Math.max(6, (item.events / maxAppEvents) * 100)}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-[#9ca3af] ml-3 shrink-0">
                          {formatCompact(item.events)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-white">Top países</h2>
                {currentApp?.id && (
                  <Link
                    to={`/${currentApp.id}/usage`}
                    className="text-[11px] font-medium text-[#f02e65] hover:text-[#ff527b]"
                  >
                    Ver tudo
                  </Link>
                )}
              </div>

              {countries.length === 0 ? (
                <p className="text-xs text-[#6b7280]">Sem dados de localização no período.</p>
              ) : (
                <ul className="space-y-2">
                  {countries.map((country) => (
                    <li
                      key={country.name}
                      className="flex items-center justify-between bg-[#151721] rounded-lg px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="block text-xs text-white truncate">{formatCountry(country.name)}</span>
                        <span
                          className="block h-1 rounded-full bg-[#f02e65]/60 mt-1.5"
                          style={{ width: `${Math.max(6, (country.value / maxCountryValue) * 100)}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-[#9ca3af] ml-3 shrink-0">
                        {formatCompact(country.value)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>

      {/* Top países consolidado na Visão Global */}
      {isGlobalView && countries.length > 0 && (
        <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-4 sm:p-6">
          <h2 className="text-sm font-semibold text-white mb-4">Top países (Global)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {countries.map((country) => (
              <div
                key={country.name}
                className="flex items-center justify-between bg-[#151721] rounded-lg px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <span className="block text-xs text-white truncate">{formatCountry(country.name)}</span>
                  <span
                    className="block h-1 rounded-full bg-[#f02e65]/60 mt-1.5"
                    style={{ width: `${Math.max(6, (country.value / maxCountryValue) * 100)}%` }}
                  />
                </div>
                <span className="text-[11px] text-[#9ca3af] ml-3 shrink-0">
                  {formatCompact(country.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Painéis detalhados por perfil do app (Mobile/APK vs Web/Site) */}
      {!isGlobalView && currentApp && (
        <AppAnalyticsPanels
          app={currentApp}
          baseQuery={buildStatsQuery(currentApp.id, params)}
          bandwidth={bandwidth}
        />
      )}

      {/* Streaming & Esportes (apenas para aplicativos com telemetria de mídia) */}
      {showStreamingWidgets && currentApp?.id && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <LazyLoad key={`sports-${currentApp.id}`}>
            <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-4 sm:p-6">
              <SportsWidget appId={currentApp.id} />
            </div>
          </LazyLoad>
          <LazyLoad key={`vod-${currentApp.id}`}>
            <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-4 sm:p-6">
              <VodMediaWidget appId={currentApp.id} />
            </div>
          </LazyLoad>
        </div>
      )}

      {/* Ações rápidas */}
      {currentApp?.id && (
        <div className="flex justify-end">
          <Link
            to={`/${currentApp.id}/usage`}
            className="flex items-center space-x-1.5 text-xs font-medium text-[#9ca3af] hover:text-white"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Ver todo o uso</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Gráfico de linhas (SVG, dados reais)                                */
/* ------------------------------------------------------------------ */

function ActivityChart({
  data,
  period,
  formatValue = formatCompact,
  mode = 'activity',
}: {
  data: { period: string; users: number; sessions: number; events: number }[];
  period: Period;
  formatValue?: (value: number) => string;
  mode?: 'bandwidth' | 'activity';
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const width = 640;
  const height = 220;
  const padding = { top: 10, right: 8, bottom: 24, left: 40 };

  const maxValue = Math.max(1, ...data.map((row) => Math.max(row.events, row.sessions)));
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const coordFor = (index: number, value: number) => {
    const x =
      padding.left + (data.length === 1 ? innerWidth / 2 : (index / (data.length - 1)) * innerWidth);
    const y = padding.top + innerHeight - (value / maxValue) * innerHeight;
    return { x, y };
  };

  const pointFor = (index: number, value: number) => {
    const { x, y } = coordFor(index, value);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  const eventsPoints = data.map((row, index) => pointFor(index, row.events)).join(' ');
  const sessionsPoints = data.map((row, index) => pointFor(index, row.sessions)).join(' ');

  const labelIndexes = [0, Math.floor((data.length - 1) / 2), data.length - 1].filter(
    (value, index, list) => list.indexOf(value) === index
  );

  const handleMouseMove = (event: React.MouseEvent<SVGSVGElement>) => {
    if (data.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((event.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padding.left, Math.min(width - padding.right, svgX));
    if (data.length === 1) {
      setHoverIndex(0);
      return;
    }
    const ratio = (clamped - padding.left) / innerWidth;
    const idx = Math.max(0, Math.min(data.length - 1, Math.round(ratio * (data.length - 1))));
    setHoverIndex(idx);
  };

  const hovered = hoverIndex !== null ? data[hoverIndex] : null;
  const hoverX = hoverIndex !== null ? coordFor(hoverIndex, 0).x : 0;
  const hoverSessionCoord = hoverIndex !== null && hovered ? coordFor(hoverIndex, hovered.sessions) : null;
  const hoverEventCoord = hoverIndex !== null && hovered ? coordFor(hoverIndex, hovered.events) : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-48 sm:h-64 cursor-crosshair"
        role="img"
        aria-label="Gráfico de eventos e sessões ao longo do tempo"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIndex(null)}
      >
        {[0, 0.5, 1].map((ratio) => {
          const y = padding.top + innerHeight * ratio;
          return (
            <g key={ratio}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={y}
                y2={y}
                stroke="#1b1e29"
                strokeWidth="1"
              />
              <text x={4} y={y + 3} fill="#6b7280" fontSize="9">
                {formatValue(Math.round(maxValue * (1 - ratio)))}
              </text>
            </g>
          );
        })}

        <polyline points={sessionsPoints} fill="none" stroke="#4ade80" strokeWidth="1.8" />
        <polyline points={eventsPoints} fill="none" stroke="#f02e65" strokeWidth="2.2" />

        {hoverIndex !== null && hovered && hoverSessionCoord && hoverEventCoord && (
          <g>
            <line
              x1={hoverX}
              x2={hoverX}
              y1={padding.top}
              y2={padding.top + innerHeight}
              stroke="#4b5563"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <circle cx={hoverSessionCoord.x} cy={hoverSessionCoord.y} r="4" fill="#4ade80" stroke="#0c0e15" strokeWidth="1.5" />
            <circle cx={hoverEventCoord.x} cy={hoverEventCoord.y} r="4" fill="#f02e65" stroke="#0c0e15" strokeWidth="1.5" />
          </g>
        )}

        {labelIndexes.map((index) => {
          const x =
            padding.left +
            (data.length === 1 ? innerWidth / 2 : (index / (data.length - 1)) * innerWidth);
          return (
            <text
              key={index}
              x={x}
              y={height - 6}
              fill="#6b7280"
              fontSize="9"
              textAnchor={index === 0 ? 'start' : index === data.length - 1 ? 'end' : 'middle'}
            >
              {formatPeriodLabel(data[index].period, period)}
            </text>
          );
        })}
      </svg>

      {hoverIndex !== null && hovered && (
        <div
          className="pointer-events-none absolute top-2 z-10 rounded-xl border border-[#232736] bg-[#151721]/95 px-3 py-2 text-[11px] shadow-xl backdrop-blur"
          style={{
            left: `${Math.min(72, Math.max(8, (hoverX / width) * 100))}%`,
            transform: hoverX / width > 0.65 ? 'translateX(-85%)' : 'translateX(8px)',
          }}
        >
          <p className="font-semibold text-white mb-1">{formatPeriodLabel(hovered.period, period)}</p>
          {mode === 'bandwidth' ? (
            <div className="space-y-0.5">
              <p className="flex items-center justify-between gap-4 text-[#9ca3af]">
                <span className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4ade80]" />
                  Entrada
                </span>
                <span className="font-medium text-white">{formatValue(hovered.sessions)}</span>
              </p>
              <p className="flex items-center justify-between gap-4 text-[#9ca3af]">
                <span className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#f02e65]" />
                  Saída
                </span>
                <span className="font-medium text-white">{formatValue(hovered.events)}</span>
              </p>
              <div className="border-t border-[#232736] pt-1 mt-1 flex items-center justify-between gap-4">
                <span className="text-[#9ca3af]">Total</span>
                <span className="font-bold text-white">{formatValue(hovered.sessions + hovered.events)}</span>
              </div>
              <p className="text-[10px] text-[#6b7280] text-right">{formatCompact(hovered.users)} reqs</p>
            </div>
          ) : (
            <div className="space-y-0.5">
              <p className="flex items-center justify-between gap-4 text-[#9ca3af]">
                <span className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#f02e65]" />
                  Eventos
                </span>
                <span className="font-medium text-white">{formatValue(hovered.events)}</span>
              </p>
              <p className="flex items-center justify-between gap-4 text-[#9ca3af]">
                <span className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4ade80]" />
                  Sessões
                </span>
                <span className="font-medium text-white">{formatValue(hovered.sessions)}</span>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

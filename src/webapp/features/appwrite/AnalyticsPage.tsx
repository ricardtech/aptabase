import { useState } from 'react';
import { Calendar, ChevronDown, Eye, ArrowUpRight, Plus, X } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useApps, useCurrentApp } from '@features/apps';
import { formatCompact, formatCountry, formatDuration } from './format';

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

export function AnalyticsPage() {
  const currentApp = useCurrentApp();
  const { apps, createApp } = useApps();
  const queryClient = useQueryClient();

  const [period, setPeriod] = useState<Period>('24h');
  const [showCreate, setShowCreate] = useState(false);
  const [newAppName, setNewAppName] = useState('');
  const [creating, setCreating] = useState(false);

  const params = buildPeriodParams(period);
  const query = new URLSearchParams();
  if (currentApp?.id) query.set('appId', currentApp.id);
  if (params.startDate) query.set('startDate', params.startDate);
  if (params.endDate) query.set('endDate', params.endDate);
  const baseQuery = query.toString();

  const { data: keyMetrics, isLoading: loadingMetrics } = useQuery<KeyMetrics | null>({
    queryKey: ['key-metrics', currentApp?.id, period],
    queryFn: async () => {
      const response = await fetch(`/api/_stats/metrics?${baseQuery}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!currentApp?.id,
  });

  const { data: periodic, isLoading: loadingPeriodic } = useQuery<PeriodicRow[]>({
    queryKey: ['periodic', currentApp?.id, period],
    queryFn: async () => {
      const response = await fetch(`/api/_stats/periodic?${baseQuery}&granularity=${params.granularity}`);
      if (!response.ok) return [];
      const rows = await response.json();
      return Array.isArray(rows) ? rows : [];
    },
    enabled: !!currentApp?.id,
  });

  const { data: topCountries } = useQuery<TopItem[]>({
    queryKey: ['top-countries', currentApp?.id, period],
    queryFn: async () => {
      const response = await fetch(`/api/_stats/top-countries?${baseQuery}`);
      if (!response.ok) return [];
      const rows = await response.json();
      return Array.isArray(rows) ? rows : [];
    },
    enabled: !!currentApp?.id,
  });

  const { data: liveSessions } = useQuery<unknown[]>({
    queryKey: ['live-sessions-count', currentApp?.id],
    queryFn: async () => {
      if (!currentApp?.id) return [];
      const response = await fetch(`/api/_stats/live-sessions?appId=${currentApp.id}`);
      if (!response.ok) return [];
      const rows = await response.json();
      return Array.isArray(rows) ? rows : [];
    },
    enabled: !!currentApp?.id,
  });

  if (!currentApp?.id) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-[#9ca3af]">Selecione um aplicativo para ver o painel.</p>
      </div>
    );
  }

  const current = keyMetrics?.current ?? {};
  const previous = keyMetrics?.previous ?? undefined;

  const metrics = {
    dailyUsers: Number(current.dailyUsers ?? current.DailyUsers ?? 0),
    sessions: Number(current.sessions ?? current.Sessions ?? 0),
    events: Number(current.events ?? current.Events ?? 0),
    durationSeconds: Number(current.durationSeconds ?? current.DurationSeconds ?? 0),
  };

  const previousMetrics = previous
    ? {
        dailyUsers: Number(previous.dailyUsers ?? previous.DailyUsers ?? 0),
        sessions: Number(previous.sessions ?? previous.Sessions ?? 0),
        events: Number(previous.events ?? previous.Events ?? 0),
        durationSeconds: Number(previous.durationSeconds ?? previous.DurationSeconds ?? 0),
      }
    : undefined;

  const series = (periodic ?? []).map((row) => ({
    period: row.period,
    users: Number(row.users ?? row.Users ?? 0),
    sessions: Number(row.sessions ?? row.Sessions ?? 0),
    events: Number(row.events ?? row.Events ?? 0),
  }));

  const countries = (topCountries ?? [])
    .map((item) => ({
      name: String(item.name ?? item.Name ?? '—'),
      value: Number(item.value ?? item.Value ?? 0),
    }))
    .slice(0, 6);

  const maxCountryValue = countries.reduce((max, item) => Math.max(max, item.value), 0) || 1;

  const handleCreateApp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newAppName.trim();
    if (!name || creating) return;

    setCreating(true);
    try {
      await createApp(name);
      await queryClient.invalidateQueries({ queryKey: ['apps'] });
      setNewAppName('');
      setShowCreate(false);
    } finally {
      setCreating(false);
    }
  };

  const kpis = [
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
      label: 'Eventos',
      value: formatCompact(metrics.events),
      change: delta(metrics.events, previousMetrics?.events),
    },
    {
      label: 'Duração média',
      value: formatDuration(metrics.durationSeconds),
      change: delta(metrics.durationSeconds, previousMetrics?.durationSeconds),
    },
    {
      label: 'Sessões ao vivo',
      value: formatCompact(liveSessions?.length ?? 0),
      change: { label: 'agora', positive: null as boolean | null },
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Visão geral</h1>
          <p className="text-sm text-[#9ca3af] mt-1">
            Telemetria e engajamento de {currentApp.name}.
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
            <h2 className="text-sm font-semibold text-white">Atividade ao longo do tempo</h2>
            <div className="flex items-center space-x-4 text-[11px] text-[#9ca3af]">
              <span className="flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-[#4ade80]" />
                <span>Sessões</span>
              </span>
              <span className="flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-[#f02e65]" />
                <span>Eventos</span>
              </span>
            </div>
          </div>

          {loadingPeriodic ? (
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
            Dados agregados a partir dos eventos recebidos neste aplicativo.
          </p>
        </div>

        <div className="p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">Top países</h2>
            <a href="/usage" className="text-[11px] font-medium text-[#f02e65] hover:text-[#ff527b]">
              Ver tudo
            </a>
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
                    <span className="block h-1 rounded-full bg-[#f02e65]/60 mt-1.5" style={{ width: `${Math.max(6, (country.value / maxCountryValue) * 100)}%` }} />
                  </div>
                  <span className="text-[11px] text-[#9ca3af] ml-3 shrink-0">
                    {formatCompact(country.value)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Aplicativos */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Aplicativos</h2>
          <button
            type="button"
            onClick={() => setShowCreate((open) => !open)}
            className="flex items-center space-x-1.5 bg-[#f02e65] hover:bg-[#d81b52] text-white text-xs font-semibold px-3 py-2 rounded-lg transition"
          >
            {showCreate ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showCreate ? 'Cancelar' : 'Adicionar app'}</span>
          </button>
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreateApp}
            className="flex flex-col sm:flex-row gap-2 bg-[#0c0e15] border border-[#1b1e29] rounded-xl p-3"
          >
            <input
              type="text"
              value={newAppName}
              onChange={(e) => setNewAppName(e.target.value)}
              placeholder="Nome do novo aplicativo"
              aria-label="Nome do novo aplicativo"
              className="flex-1 h-10 rounded-md border border-[#232736] bg-[#08090e] px-3 text-sm text-white placeholder:text-[#6b7280] focus:outline-none focus:border-[#f02e65]"
            />
            <button
              type="submit"
              disabled={creating || newAppName.trim().length === 0}
              className="h-10 px-4 rounded-md bg-[#f02e65] text-white text-sm font-semibold hover:bg-[#d81b52] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {creating ? 'Criando...' : 'Criar aplicativo'}
            </button>
          </form>
        )}

        {apps.length === 0 ? (
          <p className="text-sm text-[#9ca3af]">Nenhum aplicativo encontrado.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
            {apps.map((app) => (
              <a
                key={app.id}
                href={`/${app.id}`}
                className="bg-[#0c0e15] p-4 sm:p-5 rounded-xl border border-[#1b1e29] flex items-center justify-between gap-3 hover:border-[#f02e65]/40 transition"
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[#1f2433] flex items-center justify-center font-bold text-[#f02e65] shrink-0">
                    {app.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white truncate">{app.name}</h3>
                    <span className="text-xs text-[#9ca3af] truncate block">{app.appKey}</span>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#6b7280] shrink-0" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Ações rápidas */}
      <div className="flex justify-end">
        <a
          href="/usage"
          className="flex items-center space-x-1.5 text-xs font-medium text-[#9ca3af] hover:text-white"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Ver todo o uso</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Gráfico de linhas (SVG, dados reais)                                */
/* ------------------------------------------------------------------ */

function ActivityChart({
  data,
  period,
}: {
  data: { period: string; users: number; sessions: number; events: number }[];
  period: Period;
}) {
  const width = 640;
  const height = 220;
  const padding = { top: 10, right: 8, bottom: 24, left: 40 };

  const maxValue = Math.max(1, ...data.map((row) => Math.max(row.events, row.sessions)));
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const pointFor = (index: number, value: number) => {
    const x =
      padding.left + (data.length === 1 ? innerWidth / 2 : (index / (data.length - 1)) * innerWidth);
    const y = padding.top + innerHeight - (value / maxValue) * innerHeight;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  const eventsPoints = data.map((row, index) => pointFor(index, row.events)).join(' ');
  const sessionsPoints = data.map((row, index) => pointFor(index, row.sessions)).join(' ');

  const labelIndexes = [0, Math.floor((data.length - 1) / 2), data.length - 1].filter(
    (value, index, list) => list.indexOf(value) === index
  );

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-48 sm:h-64"
      role="img"
      aria-label="Gráfico de eventos e sessões ao longo do tempo"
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
              {formatCompact(Math.round(maxValue * (1 - ratio)))}
            </text>
          </g>
        );
      })}

      <polyline points={sessionsPoints} fill="none" stroke="#4ade80" strokeWidth="1.8" />
      <polyline points={eventsPoints} fill="none" stroke="#f02e65" strokeWidth="2.2" />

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
  );
}

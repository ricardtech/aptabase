import { useMemo, useState } from 'react';
import { Calendar, ChevronDown, Layers } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useCurrentApp } from '@features/apps';
import { formatCompact, formatCountry, formatDuration } from './format';

/* ------------------------------------------------------------------ */
/* Tipos                                                               */
/* ------------------------------------------------------------------ */

type TopItem = { name?: string; Name?: string; value?: number; Value?: number };

type KeyMetrics = {
  current?: {
    dailyUsers?: number;
    sessions?: number;
    events?: number;
    durationSeconds?: number;
    DailyUsers?: number;
    Sessions?: number;
    Events?: number;
    DurationSeconds?: number;
  } | null;
};

type Period = '24h' | '7d' | '30d' | 'all';
type ResourceTab = 'eventos' | 'sistemas' | 'versoes' | 'paises' | 'dispositivos';

const PERIOD_LABEL: Record<Period, string> = {
  '24h': 'Últimas 24 horas',
  '7d': 'Últimos 7 dias',
  '30d': 'Últimos 30 dias',
  all: 'Todo o período',
};

const TABS: { id: ResourceTab; label: string; endpoint: string; empty: string }[] = [
  { id: 'eventos', label: 'Eventos', endpoint: 'top-events', empty: 'Nenhum evento no período.' },
  { id: 'sistemas', label: 'Sistemas', endpoint: 'top-operatingsystems', empty: 'Nenhum sistema operacional no período.' },
  { id: 'versoes', label: 'Versões', endpoint: 'top-appversions', empty: 'Nenhuma versão de app no período.' },
  { id: 'paises', label: 'Países', endpoint: 'top-countries', empty: 'Nenhum país no período.' },
  { id: 'dispositivos', label: 'Dispositivos', endpoint: 'top-devices', empty: 'Nenhum dispositivo no período.' },
];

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

function displayName(tab: ResourceTab, raw: string): string {
  if (!raw) return tab === 'dispositivos' ? 'Modelo desconhecido' : 'Desconhecido';
  if (tab === 'paises') return formatCountry(raw);
  return raw;
}

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */

export function UsagePage() {
  const currentApp = useCurrentApp();
  const [tab, setTab] = useState<ResourceTab>('eventos');
  const [period, setPeriod] = useState<Period>('7d');

  const params = useMemo(() => buildPeriodParams(period), [period]);
  const baseQuery = useMemo(() => {
    const query = new URLSearchParams();
    if (currentApp?.id) query.set('appId', currentApp.id);
    if (params.startDate) query.set('startDate', params.startDate);
    if (params.endDate) query.set('endDate', params.endDate);
    query.set('granularity', params.granularity);
    return query.toString();
  }, [currentApp?.id, params]);

  const activeTab = TABS.find((item) => item.id === tab) ?? TABS[0];

  const { data: metrics } = useQuery<KeyMetrics | null>({
    queryKey: ['usage-metrics', currentApp?.id, period],
    queryFn: async () => {
      const response = await fetch(`/api/_stats/metrics?${baseQuery}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!currentApp?.id,
  });

  const { data: topItems, isLoading } = useQuery<TopItem[]>({
    queryKey: ['usage-top', activeTab.endpoint, currentApp?.id, period],
    queryFn: async () => {
      const response = await fetch(`/api/_stats/${activeTab.endpoint}?${baseQuery}`);
      if (!response.ok) return [];
      const rows = await response.json();
      return Array.isArray(rows) ? rows : [];
    },
    enabled: !!currentApp?.id,
  });

  if (!currentApp?.id) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-sm text-[#9ca3af]">Selecione um aplicativo para ver o uso.</p>
      </div>
    );
  }

  const current = metrics?.current ?? {};
  const totals = {
    users: Number(current.dailyUsers ?? current.DailyUsers ?? 0),
    sessions: Number(current.sessions ?? current.Sessions ?? 0),
    events: Number(current.events ?? current.Events ?? 0),
    duration: Number(current.durationSeconds ?? current.DurationSeconds ?? 0),
  };

  const items = (topItems ?? [])
    .map((item) => ({
      name: String(item.name ?? item.Name ?? ''),
      value: Number(item.value ?? item.Value ?? 0),
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  const maxValue = items.reduce((max, item) => Math.max(max, item.value), 0) || 1;

  const summary = [
    { label: 'Usuários', value: formatCompact(totals.users) },
    { label: 'Sessões', value: formatCompact(totals.sessions) },
    { label: 'Eventos', value: formatCompact(totals.events) },
    { label: 'Duração média', value: formatDuration(totals.duration) },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Uso</h1>
          <p className="text-sm text-[#9ca3af] mt-1">
            Detalhamento de eventos, plataformas e audiência de {currentApp.name}.
          </p>
        </div>

        <div className="relative self-start md:self-auto">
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
          <Calendar className="absolute left-3 top-3 w-3.5 h-3.5 text-[#9ca3af] pointer-events-none" />
          <ChevronDown className="absolute right-2.5 top-3 w-3.5 h-3.5 text-[#9ca3af] pointer-events-none" />
        </div>
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {summary.map((item) => (
          <div key={item.label} className="bg-[#0c0e15] rounded-xl border border-[#1b1e29] px-4 py-3">
            <span className="block text-[11px] uppercase tracking-wide text-[#6b7280]">{item.label}</span>
            <span className="mt-1 block text-xl font-bold text-white">{item.value}</span>
          </div>
        ))}
      </div>

      {/* Abas */}
      <div
        role="tablist"
        aria-label="Dimensão de uso"
        className="flex gap-1 overflow-x-auto border-b border-[#1b1e29] pb-px"
      >
        {TABS.map((item) => {
          const active = item.id === tab;
          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                active
                  ? 'border-[#f02e65] text-white'
                  : 'border-transparent text-[#9ca3af] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Ranking */}
      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-4 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#f02e65] shrink-0" />
          <h2 className="text-sm font-bold text-white">
            Top {activeTab.label.toLowerCase()}
          </h2>
        </div>

        {isLoading ? (
          <p className="py-10 text-center text-xs text-[#6b7280]">Carregando dados...</p>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#6b7280]">{activeTab.empty}</p>
        ) : (
          <ul className="space-y-2">
            {items.map((item, index) => (
              <li key={`${item.name}-${index}`} className="flex items-center gap-3">
                <span className="w-5 shrink-0 text-right text-[11px] font-mono text-[#6b7280]">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-xs text-white">
                      {displayName(tab, item.name)}
                    </span>
                    <span className="shrink-0 text-[11px] text-[#9ca3af]">
                      {formatCompact(item.value)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#151721]">
                    <div
                      className="h-full rounded-full bg-[#f02e65]"
                      style={{ width: `${Math.max(3, (item.value / maxValue) * 100)}%` }}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-[11px] text-[#6b7280]">
        Valores agregados a partir dos eventos recebidos pelo aplicativo no período selecionado.
      </p>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Activity as ActivityIcon, ChevronLeft, ChevronRight, Clock, Globe, MonitorSmartphone, Network, Server, Smartphone } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useCurrentApp } from '@features/apps';
import { hasStreamingTelemetry } from '../analytics/dashboard/sports-classifier';
import { formatCountry, formatDateTime, formatDuration } from './format';

type LiveSession = {
  id?: string;
  startedAt?: string;
  duration?: number;
  eventsCount?: number;
  appVersion?: string;
  countryCode?: string;
  regionName?: string;
  osName?: string;
  osVersion?: string;
  deviceModel?: string;
  clientIp?: string | null;
  dnsHost?: string | null;
  userName?: string | null;
};

type ActivitySessionsResponse = {
  items: LiveSession[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

const PAGE_SIZE = 25;

export function ActivityPage() {
  const currentApp = useCurrentApp();
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [currentApp?.id]);

  const { data: pagedData, isLoading } = useQuery<ActivitySessionsResponse>({
    queryKey: ['activity-sessions', currentApp?.id, page, PAGE_SIZE],
    queryFn: async () => {
      if (!currentApp?.id) {
        return { items: [], total: 0, page: 1, pageSize: PAGE_SIZE, totalPages: 1 };
      }
      const response = await fetch(
        `/api/_stats/activity-sessions?appId=${encodeURIComponent(currentApp.id)}&page=${page}&pageSize=${PAGE_SIZE}`,
      );
      if (!response.ok) {
        return { items: [], total: 0, page, pageSize: PAGE_SIZE, totalPages: 1 };
      }
      const payload = await response.json();
      return {
        items: Array.isArray(payload?.items) ? payload.items : [],
        total: Number(payload?.total ?? 0),
        page: Number(payload?.page ?? page),
        pageSize: Number(payload?.pageSize ?? PAGE_SIZE),
        totalPages: Math.max(1, Number(payload?.totalPages ?? 1)),
      };
    },
    enabled: !!currentApp?.id,
    refetchInterval: page === 1 ? 15_000 : false,
    refetchIntervalInBackground: false,
  });

  if (!currentApp?.id) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-sm text-[#9ca3af]">Selecione um aplicativo para ver a atividade.</p>
      </div>
    );
  }

  const sessions = pagedData?.items ?? [];
  const totalSessions = pagedData?.total ?? 0;
  const totalPages = pagedData?.totalPages ?? 1;
  const isStreamingApp = hasStreamingTelemetry(currentApp.name);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Atividade</h1>
        <p className="text-sm text-[#9ca3af] mt-1">
          Sessões recentes recebidas de {currentApp.name}.
        </p>
      </div>

      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] overflow-hidden">
        <div className="flex items-start gap-3 border-b border-[#1b1e29] px-4 py-4 sm:px-6">
          <ActivityIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#f02e65]" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-white">Histórico de Sessões</p>
            <p className="mt-1 text-xs text-[#9ca3af]">
              {totalSessions > 0
                ? `${totalSessions} ${totalSessions === 1 ? 'sessão registrada' : 'sessões registradas'} — página ${page} de ${totalPages}.`
                : 'As sessões aparecem aqui assim que o aplicativo enviar eventos.'}
            </p>
          </div>
        </div>

        {isLoading ? (
          <p className="py-12 text-center text-xs text-[#6b7280]">Carregando sessões...</p>
        ) : sessions.length === 0 ? (
          <div className="p-8 text-center text-[#6b7280]">
            <ActivityIcon className="mx-auto mb-3 h-12 w-12 opacity-40 text-[#f02e65]" />
            <p className="text-sm font-medium text-white">Nenhuma atividade recente</p>
            <p className="mt-1 text-xs text-[#9ca3af]">
              As sessões aparecem aqui assim que o aplicativo enviar eventos.
            </p>
          </div>
        ) : (
          <ul className="max-h-[36rem] divide-y divide-[#232736] overflow-y-auto">
            {sessions.map((session, index) => {
              const displayUser = session.userName || session.id || 'Usuário anônimo';
              const initials = displayUser.slice(0, 2).toUpperCase();
              const locationLabel = [
                session.regionName,
                session.countryCode ? formatCountry(session.countryCode) : null,
              ]
                .filter(Boolean)
                .join(', ');

              return (
                <li key={session.id ?? index}>
                  <Link
                    to={`/${currentApp.id}/live/${encodeURIComponent(session.id || '')}`}
                    className="flex flex-col gap-2 px-4 py-3.5 hover:bg-[#151721]/60 transition sm:flex-row sm:items-center sm:gap-4 sm:px-6"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1f2433] font-mono text-xs font-bold text-[#f02e65]">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-white">
                            {displayUser}
                          </p>
                          {session.appVersion && (
                            <span className="rounded bg-[#151721] px-1.5 py-0.5 text-[10px] font-medium text-[#9ca3af] border border-[#232736]">
                              v{session.appVersion}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#9ca3af]">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3 shrink-0" />
                            {formatDateTime(session.startedAt)}
                          </span>
                          <span className="flex items-center gap-1">
                            <MonitorSmartphone className="h-3 w-3 shrink-0" />
                            {session.osName
                              ? `${session.osName}${session.osVersion ? ` ${session.osVersion}` : ''}`
                              : 'Sistema desconhecido'}
                          </span>
                          {session.deviceModel && (
                            <span className="flex items-center gap-1">
                              <Smartphone className="h-3 w-3 shrink-0" />
                              {session.deviceModel}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Globe className="h-3 w-3 shrink-0" />
                            {locationLabel || '—'}
                          </span>
                          {session.clientIp && (
                            <span className="flex items-center gap-1 font-mono text-white/80">
                              <Network className="h-3 w-3 shrink-0 text-[#4ade80]" />
                              {session.clientIp}
                            </span>
                          )}
                          {isStreamingApp && session.dnsHost && (
                            <span className="flex items-center gap-1 font-mono text-white/80">
                              <Server className="h-3 w-3 shrink-0 text-[#f02e65]" />
                              {session.dnsHost}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 pl-13 text-right sm:pl-0">
                      <div>
                        <p className="text-xs font-medium text-white">
                          {session.eventsCount ?? 0} eventos
                        </p>
                        <p className="text-[10px] text-[#6b7280]">
                          {formatDuration(session.duration)}
                        </p>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#1b1e29] px-4 py-3 sm:px-6">
            <p className="text-xs text-[#9ca3af]">
              Mostrando {sessions.length} de {totalSessions} sessões
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || isLoading}
                className="inline-flex items-center gap-1 rounded-lg border border-[#232736] bg-[#151721] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#1f2433] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Anterior
              </button>
              <span className="text-xs font-medium text-[#9ca3af]">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || isLoading}
                className="inline-flex items-center gap-1 rounded-lg border border-[#232736] bg-[#151721] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#1f2433] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Próxima
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { AlertTriangle, CheckCircle, Clock, ShieldAlert } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useCurrentApp } from '@features/apps';

/** Formato devolvido por GET /api/monitors */
type Monitor = {
  id: number;
  name: string;
  kind: string;
  target: string;
  threshold: number;
  intervalSeconds: number;
  enabled: boolean;
  lastStatus: string | null;
  lastCheckedAt: string | null;
  lastError?: string | null;
  alertWhatsGo: boolean;
  alertTelegram: boolean;
};

type MonitorsResult = {
  monitors: Monitor[];
  forbidden: boolean;
};

export function MonitorsPage() {
  const currentApp = useCurrentApp();

  const { data, isLoading } = useQuery<MonitorsResult>({
    queryKey: ['monitors'],
    queryFn: async () => {
      const response = await fetch('/api/monitors');

      // A rota é restrita ao proprietário da instância.
      if (response.status === 403) return { monitors: [], forbidden: true };
      if (!response.ok) return { monitors: [], forbidden: false };

      const monitors = (await response.json()) as Monitor[];
      return { monitors: Array.isArray(monitors) ? monitors : [], forbidden: false };
    },
    enabled: !!currentApp?.id,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const monitors = data?.monitors ?? [];
  const forbidden = data?.forbidden ?? false;

  const firing = monitors.filter((m) => m.lastStatus === 'falha').length;
  const ok = monitors.filter((m) => m.lastStatus === 'ok').length;
  const unknown = monitors.length - firing - ok;
  const successRate = ok + firing > 0 ? Math.round((ok / (ok + firing)) * 100) : 0;

  const lastCheckedLabel = (value: string | null) => {
    if (!value) return 'Nunca verificado';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? 'Nunca verificado'
      : date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Monitores</h1>
        <p className="text-sm text-[#9ca3af] mt-1">
          Acompanhamento de endpoints HTTP e alertas por limite de uso.
        </p>
      </div>

      {forbidden && (
        <div className="bg-[#0c0e15] rounded-2xl border border-[#f02e65]/30 p-4 sm:p-6 flex items-start space-x-3">
          <ShieldAlert className="w-5 h-5 text-[#f02e65] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-white">Acesso restrito</p>
            <p className="text-xs text-[#9ca3af] mt-1">
              Apenas o proprietário da instância pode visualizar e gerenciar monitores.
            </p>
          </div>
        </div>
      )}

      {/* Status geral */}
      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-4 sm:p-6">
        <div className="flex items-center space-x-2 mb-4">
          <AlertTriangle className="w-5 h-5 text-[#f02e65] shrink-0" />
          <span className="text-sm font-medium text-white">Status dos monitores</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-[#151721] rounded px-3 py-2 text-center">
            <span className="text-xs font-medium text-[#f02e65]">Com falha</span>
            <span className="block text-2xl font-bold text-white">{firing}</span>
          </div>
          <div className="bg-[#151721] rounded px-3 py-2 text-center">
            <span className="text-xs font-medium text-[#4ade80]">Saudáveis</span>
            <span className="block text-2xl font-bold text-white">{ok}</span>
          </div>
          <div className="bg-[#151721] rounded px-3 py-2 text-center">
            <span className="text-xs font-medium text-[#9ca3af]">Sem verificação</span>
            <span className="block text-2xl font-bold text-white">{unknown}</span>
          </div>
        </div>
      </div>

      {/* Lista de monitores */}
      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1b1e29]">
          <h3 className="text-sm font-bold text-white">Verificações configuradas</h3>
        </div>
        <div className="p-4">
          {isLoading ? (
            <p className="text-center text-xs text-[#6b7280]">Carregando monitores...</p>
          ) : monitors.length > 0 ? (
            <div className="space-y-3">
              {monitors.map((monitor) => {
                const healthy = monitor.lastStatus === 'ok';
                return (
                  <div
                    key={monitor.id}
                    className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3 px-1 sm:px-2 py-3 border-b border-[#232736] last:border-0 last:pb-1"
                  >
                    <div className="w-8 h-8 rounded-md bg-[#1f2433] flex items-center justify-center flex-shrink-0">
                      {healthy ? (
                        <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-[#f02e65] shrink-0" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white truncate">{monitor.name}</p>
                      <p className="text-xs text-[#9ca3af] truncate">{monitor.target}</p>
                      <p className="text-[11px] text-[#6b7280] flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 shrink-0" />
                        {lastCheckedLabel(monitor.lastCheckedAt)}
                        {!monitor.enabled && ' · desativado'}
                      </p>
                    </div>
                    <div className="pl-11 sm:pl-0 text-left sm:text-right shrink-0">
                      <p
                        className={`text-xs font-medium ${
                          healthy ? 'text-[#4ade80]' : monitor.lastStatus ? 'text-[#f02e65]' : 'text-[#9ca3af]'
                        }`}
                      >
                        {monitor.lastStatus ?? 'desconhecido'}
                      </p>
                      <p className="text-[10px] text-[#6b7280]">a cada {monitor.intervalSeconds}s</p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-center py-8 text-xs text-[#6b7280]">
              {forbidden ? 'Sem permissão para listar monitores.' : 'Nenhum monitor configurado.'}
            </p>
          )}
        </div>
      </div>

      {/* Métricas em tempo real */}
      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-4 sm:p-6">
        <h3 className="text-sm font-bold text-white mb-4">Métricas em tempo real</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-[#151721] rounded px-3 py-2 text-center">
            <span className="text-xs text-[#9ca3af]">Total de verificações</span>
            <span className="block text-2xl font-bold text-white">{ok + firing}</span>
          </div>
          <div className="bg-[#151721] rounded px-3 py-2 text-center">
            <span className="text-xs text-[#4ade80]">Taxa de sucesso</span>
            <span className="block text-2xl font-bold text-white">{successRate}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

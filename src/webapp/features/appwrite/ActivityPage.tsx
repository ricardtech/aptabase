import React, { useEffect } from 'react';
import { AlertTriangle, ShieldAlert, Terminal, Globe, Clock, Activity as ActivityIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useApps, useCurrentApp } from '@features/apps';

export function ActivityPage() {
  const { apps } = useApps();
  const currentApp = useCurrentApp();

  const { data: recentSessions, isLoading } = useQuery({
    queryKey: ['live-sessions', currentApp?.id],
    queryFn: async () => {
      if (!currentApp?.id) return null;
      const response = await fetch(`/api/_stats/live-sessions?appId=${currentApp.id}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!currentApp?.id,
  });

  const { data: engagement, isLoading: loading2 } = useQuery({
    queryKey: ['engagement', currentApp?.id],
    queryFn: async () => {
      if (!currentApp?.id) return null;
      const response = await fetch(`/api/_stats/engagement?appId=${currentApp.id}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!currentApp?.id,
  });

  if (isLoading || !currentApp?.id) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-[#9ca3af]">Selecionando um aplicativo para ver atividade...</p>
      </div>
    );
  }

  const sessions = recentSessions || [];
  const engagementData = engagement || { Sessions: 0, BouncedSessions: 0, ViewsPerVisit: 0, BounceRate: 0 };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Activity</h1>
        <p className="text-sm text-[#9ca3af] mt-1">Every change to this project is logged here: who made it, from where, and when.</p>
      </div>

      {/* Retention Banner */}
      <div className="bg-[#1c1815] border border-[#f59e0b]/30 rounded-xl p-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <AlertTriangle className="w-4 h-4 text-[#f59e0b] shrink-0" />
          <div>
            <span className="font-semibold text-white">Histórico limitado</span>
            <span className="text-[#d1d5db] text-xs"> Seu plano inclui 1 dia de histórico de atividade. Upgrade para retenção maior.</span>
          </div>
        </div>
        <button className="bg-[#f59e0b] hover:bg-[#d97706] text-black text-xs font-bold px-3 py-1.5 rounded-lg transition shrink-0">
          Upgrade
        </button>
      </div>

      {/* Audit Trail */}
      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] overflow-hidden">
        <div className="bg-[#0c0e15] px-6 py-4 border-b border-[#1b1e29]">
          <div className="flex items-start space-x-3">
            <ActivityIcon className="w-5 h-5 mt-1 text-[#f02e65] shrink-0" />
            <div>
              <p className="text-sm font-medium text-white">Recent project activity</p>
              <p className="text-xs text-[#9ca3af] mt-1">Actions performed by team members, API keys, or webhooks will appear here.</p>
            </div>
          </div>
        </div>

        <div className="bg-[#0c0e15] rounded-b-2xl border border-[#1b1e29] max-h-96 overflow-y-auto">
          {sessions.length > 0 ? (
            <div className="space-y-2 px-3 pb-3">
              {sessions.map((session: any, index: number) => (
                <div key={index} className="flex items-start space-x-3 px-2 py-1 border-b border-[#232736] last:border-0 last:pb-1">
                  <div className="w-8 h-8 rounded-md bg-[#1f2433] flex items-center justify-center flex-shrink-0">
                    <span className="text-xs font-bold text-white">{session.id?.substring(0, 6) || '-'}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{session.appVersion || 'N/A'}</p>
                    <p className="text-xs text-[#9ca3af]">{session.startedAt ? new Date(session.startedAt).toLocaleDateString('pt-BR') : 'N/A'}</p>
                  </div>
                  <div className="w-12 text-right">
                    <p className="text-xs font-medium text-white">{session.eventsCount || 0} events</p>
                    <p className="text-[10px] text-[#6b7280]">{session.duration ? `${session.duration}s` : '0s'}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-[#6b7280]">
              <ActivityIcon className="w-12 h-12 mx-auto mb-3 opacity-40 text-[#f02e65]" />
              <p className="text-sm font-medium text-white">Nenhuma atividade recente</p>
              <p className="text-xs text-[#9ca3af] mt-1">Actions performed by team members, API keys, or webhooks will appear here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { Calendar, ChevronDown, AlertTriangle, Eye, ArrowUpRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useApps, useCurrentApp } from '@features/apps';

export function AnalyticsPage() {
  const { apps } = useApps();
  const currentApp = useCurrentApp();
  const [period, setPeriod] = useState('all');

  const { data: keyMetrics, isLoading } = useQuery({
    queryKey: ['key-metrics', currentApp?.id, period],
    queryFn: async () => {
      if (!currentApp?.id) return null;
      const response = await fetch(`/api/_stats/metrics?appId=${currentApp.id}&period=${period}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!currentApp?.id,
  });

  const { data: engagement, isLoading: loading2 } = useQuery({
    queryKey: ['engagement', currentApp?.id, period],
    queryFn: async () => {
      if (!currentApp?.id) return null;
      const response = await fetch(`/api/_stats/engagement?appId=${currentApp.id}&period=${period}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!currentApp?.id,
  });

  const { data: topCountries, isLoading: loading3 } = useQuery({
    queryKey: ['top-countries', currentApp?.id, period],
    queryFn: async () => {
      if (!currentApp?.id) return null;
      const response = await fetch(`/api/_stats/top-countries?appId=${currentApp.id}&period=${period}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!currentApp?.id,
  });

  const { data: topOs, isLoading: loading4 } = useQuery({
    queryKey: ['top-os', currentApp?.id, period],
    queryFn: async () => {
      if (!currentApp?.id) return null;
      const response = await fetch(`/api/_stats/top-osversions?appId=${currentApp.id}&period=${period}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!currentApp?.id,
  });

  if (isLoading || !currentApp?.id) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-[#9ca3af]">Selecionando um aplicativo para ver analytics...</p>
      </div>
    );
  }

  const metrics = keyMetrics?.current || { DailyUsers: 0, Sessions: 0, Events: 0 };
  const engagementData = engagement || { bounceRate: 0, viewsPerVisit: 0 };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Painel</h1>
          <p className="text-sm text-[#9ca3af] mt-1">Visão geral de telemetria e engajamento dos aplicativos.</p>
        </div>

        <div className="flex items-center space-x-3">
          <div className="relative">
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="bg-[#0c0e15] border border-[#232736] text-white text-xs font-medium rounded-lg px-3 py-2 pr-8 focus:outline-none focus:border-[#f02e65] appearance-none cursor-pointer"
            >
              <option value="all">Todo o período</option>
              <option value="24h">Últimas 24 horas</option>
              <option value="7d">Últimos 7 dias</option>
              <option value="30d">Últimos 30 dias</option>
            </select>
            <ChevronDown className="absolute right-2.5 top-2.5 w-3.5 h-3.5 text-[#9ca3af] pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Critical Errors Card */}
      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-[#f02e65]/10 border border-[#f02e65]/20 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-[#f02e65]" />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#9ca3af]">Erros Críticos</span>
            <div className="flex items-baseline space-x-3 mt-0.5">
              <span className="text-2xl font-black text-white">0</span>
              <span className="text-xs text-[#6b7280]">fatais no período</span>
            </div>
          </div>
        </div>
        <button className="text-xs font-semibold text-[#f02e65] hover:text-[#ff527b] flex items-center space-x-1 transition">
          <span>Ver detalhes</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6 space-y-2">
          <span className="text-xs font-semibold text-[#9ca3af] uppercase tracking-wider">Views / Visita</span>
          <div className="text-3xl font-extrabold text-[#f02e65]">{metrics.DailyUsers.toFixed(2)}</div>
        </div>
        <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6 space-y-2">
          <span className="text-xs font-semibold text-[#9ca3af] uppercase tracking-wider">Taxa de Rejeição</span>
          <div className="text-3xl font-extrabold text-white">{engagementData.bounceRate.toFixed(1)}%</div>
        </div>
        <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6 space-y-2">
          <span className="text-xs font-semibold text-[#9ca3af] uppercase tracking-wider">Sessões</span>
          <div className="text-3xl font-extrabold text-white">{metrics.Sessions}</div>
        </div>
      </div>

      {/* Main Metrics Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6">
          <span className="text-xs font-bold uppercase tracking-wider text-[#9ca3af]">Usuários Diários</span>
          <div className="text-3xl font-extrabold text-white mt-2">{metrics.DailyUsers.toFixed(2)}</div>
        </div>
        <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6">
          <span className="text-xs font-bold uppercase tracking-wider text-[#9ca3af]">Sessões</span>
          <div className="text-3xl font-extrabold text-white mt-2">{metrics.Sessions}</div>
        </div>
        <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6">
          <span className="text-xs font-bold uppercase tracking-wider text-[#9ca3af]">Eventos</span>
          <div className="text-3xl font-extrabold text-white mt-2">{metrics.Events}</div>
        </div>
        <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6">
          <span className="text-xs font-bold uppercase tracking-wider text-[#9ca3af]">Duração Média</span>
          <div className="text-3xl font-extrabold text-white mt-2">{engagementData.viewsPerVisit.toFixed(1)}s</div>
        </div>
      </div>

      {/* Main Graph Area */}
      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6 space-y-4">
        <h3 className="text-sm font-bold text-white">Atividade ao Longo do Tempo</h3>
        <div className="h-64 bg-[#08090e] rounded-xl border border-[#1b1e29] relative flex items-end p-4">
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#f02e65]/20 to-transparent pointer-events-none" />
          <svg className="w-full h-full overflow-visible" viewBox="0 0 500 150">
            <path d="M 0 130 Q 125 100 250 80 T 500 20" fill="none" stroke="#f02e65" strokeWidth="2.5" />
          </svg>
        </div>
      </div>

      {/* Apps Grid */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-white">Aplicativos</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-[#0c0e15] p-5 rounded-xl border border-[#1b1e29] flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-lg bg-[#1f2433] flex items-center justify-center font-bold text-[#f02e65]">
                PM
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Play Max</h4>
                <span className="text-xs text-[#9ca3af]">com.ricardtech.playmax</span>
              </div>
            </div>
            <span className="text-xs bg-[#10b981]/10 text-[#10b981] font-semibold px-2 py-1 rounded">Ativo</span>
          </div>
        </div>
      </div>
    </div>
  );
}

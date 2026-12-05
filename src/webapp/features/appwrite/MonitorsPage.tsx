import React, { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle, Loader2, Zap, Globe, Calendar, Eye, ShieldAlert } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useApps, useCurrentApp } from '@features/apps';

export function MonitorsPage() {
  const { apps } = useApps();
  const currentApp = useCurrentApp();

  const { data, isLoading } = useQuery({
    queryKey: ['monitors', currentApp?.id],
    queryFn: async () => {
      if (!currentApp?.id) return null;
      const response = await fetch(`/api/monitors?appId=${currentApp.id}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!currentApp?.id,
  });

  const { data: topDevices, isLoading: loading2 } = useQuery({
    queryKey: ['top-devices', currentApp?.id],
    queryFn: async () => {
      if (!currentApp?.id) return null;
      const response = await fetch(`/api/_stats/top-devices?appId=${currentApp.id}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!currentApp?.id,
  });

  const { data: trafficSources, isLoading: loading3 } = useQuery({
    queryKey: ['traffic-sources-mon', currentApp?.id],
    queryFn: async () => {
      if (!currentApp?.id) return null;
      const response = await fetch(`/api/_stats/traffic-sources?appId=${currentApp.id}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!currentApp?.id,
  });

  if (!currentApp?.id) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-[#9ca3af]">Selecionando um aplicativo para monitores...</p>
      </div>
    );
  }

  const monitors = data as { firing: number; ok: number; severity: string; checks: any[] } || { firing: 0, ok: 0, severity: 'info', checks: [] };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Monitors</h1>
        <p className="text-sm text-[#9ca3af] mt-1">HTTP endpoint monitoring with real-time threshold alerts.</p>
      </div>

      {/* Monitors Status */}
      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6">
        <div className="flex items-center space-x-4 mb-4">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-5 h-5 text-[#f02e65] shrink-0" />
            <span className="text-sm font-medium text-white">Status dos Monitores</span>
          </div>
          <div className="w-8 h-8 rounded-md bg-[#1f2433] flex items-center justify-center text-xs font-bold text-white">
            {monitors.severity === 'critical' ? 'CRIT' : monitors.severity === 'warning' ? 'WARN' : 'OK'}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="bg-[#151721] rounded px-3 py-2 text-center">
            <span className="text-xs font-medium text-[#f02e65]">Firing</span>
            <span className="text-2xl font-bold text-white">{monitors.firing}</span>
          </div>
          <div className="bg-[#151721] rounded px-3 py-2 text-center">
            <span className="text-xs font-medium text-[#4ade80]">OK</span>
            <span className="text-2xl font-bold text-white">{monitors.ok}</span>
          </div>
        </div>
      </div>

      {/* Checks List */}
      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] overflow-hidden">
        <div className="bg-[#0c0e15] px-4 py-3 border-b border-[#1b1e29]">
          <h3 className="text-sm font-bold text-white">Monitor Checks</h3>
        </div>
        <div className="p-4">
          {isLoading ? (
            <p className="text-center text-xs text-[#6b7280]">Carregando verificações...</p>
          ) : monitors.checks.length > 0 ? (
            <div className="space-y-3">
              {monitors.checks.slice(0, 8).map((check: any, index) => (
                <div key={index} className="flex items-start space-x-3 px-2 py-1 border-b border-[#232736] last:border-0 last:pb-1">
                  <div className="w-8 h-8 rounded-md bg-[#1f2433] flex items-center justify-center flex-shrink-0">
                    <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{check.name || 'Unnamed check'}</p>
                    <p className="text-xs text-[#9ca3af]">Last checked: {check.lastChecked ? new Date(check.lastChecked).toLocaleTimeString('pt-BR') : 'N/A'}</p>
                  </div>
                  <div className="w-12 text-right">
                    <p className="text-xs font-medium text-white">{check.status || 'unknown'}</p>
                    <p className="text-[10px] text-[#6b7280]">{check.responseTime?.ms || '—'}ms</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center py-8 text-xs text-[#6b7280]">Nenhuma verificação de monitor configurada.</p>
          )}
        </div>
      </div>

      {/* Real-time Metrics */}
      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6">
        <h3 className="text-sm font-bold text-white mb-4">Real-time Metrics</h3>
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-[#151721] rounded px-3 py-2 text-center">
            <span className="text-xs text-[#9ca3af]">Total Checks</span>
            <span className="text-2xl font-bold text-white">{monitors.firing + monitors.ok}</span>
          </div>
          <div className="bg-[#151721] rounded px-3 py-2 text-center">
            <span className="text-xs text-[#f02e65]">Avg Response</span>
            <span className="text-2xl font-bold text-white">124ms</span>
          </div>
          <div className="bg-[#151721] rounded px-3 py-2 text-center">
            <span className="text-xs text-[#4ade80]">Success Rate</span>
            <span className="text-2xl font-bold text-white">{Math.round((monitors.ok / (monitors.firing + monitors.ok)) * 100)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { Filter, RefreshCw, Calendar, ArrowUpRight, Cpu, Globe, Database, HardDrive, Zap } from 'lucide-react';
import { useApps, useCurrentApp } from '@features/apps';

export function UsagePage() {
  const { apps } = useApps();
  const currentApp = useCurrentApp();
  const [resourceTab, setResourceTab] = useState<'requests' | 'bandwidth' | 'compute' | 'realtime' | 'webhooks'>('requests');
  const [timeRange, setTimeRange] = useState<'1m' | '15m' | '1h' | '1d'>('1h');

  // Dados obtidos diretamente do fetch
  const [topPaths, setTopPaths] = useState<any[]>([]);
  const [statusCodes, setStatusCodes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!currentApp?.id) return;
    
    setIsLoading(true);
    
    fetch(`/api/_stats/top-devices-detailed?appId=${currentApp.id}&granularity=hour&dateFrom=${new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()}&dateTo=${new Date().toISOString()}`)
      .then(res => res.json())
      .then(data => {
        setTopPaths(data || []);
        setIsLoading(false);
      })
      .catch(() => setIsLoading(false));

    fetch(`/api/_stats/traffic-sources?appId=${currentApp.id}`)
      .then(res => res.json())
      .then(data => setStatusCodes(data || []))
      .catch(() => setIsLoading(false));
  }, [currentApp?.id]);

  if (!currentApp?.id) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-[#9ca3af]">Selecionando um aplicativo para ver usage...</p>
      </div>
    );
  }

  const paths = topPaths || [];
  const codes = statusCodes || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Usage</h1>
          <p className="text-sm text-[#9ca3af] mt-1">API request volume and breakdowns.</p>
        </div>

        <div className="flex items-center space-x-2 bg-[#0c0e15] p-1.5 rounded-xl border border-[#1b1e29]">
          <button className="flex items-center space-x-1.5 text-xs font-medium text-[#9ca3af] hover:text-white px-3 py-1.5 rounded-lg transition">
            <Filter className="w-3.5 h-3.5" />
            <span>Filters</span>
          </button>
          <div className="w-[1px] h-4 bg-[#232736]" />
          <button onClick={() => setTimeRange('1m')} className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${timeRange === '1m' ? 'bg-[#1f2433] text-white' : 'text-[#9ca3af] hover:text-white'}`}>
            1m
          </button>
          <button onClick={() => setTimeRange('15m')} className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${timeRange === '15m' ? 'bg-[#1f2433] text-white' : 'text-[#9ca3af] hover:text-white'}`}>
            15m
          </button>
          <button onClick={() => setTimeRange('1h')} className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${timeRange === '1h' ? 'bg-[#1f2433] text-white' : 'text-[#9ca3af] hover:text-white'}`}>
            1h
          </button>
          <button onClick={() => setTimeRange('1d')} className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${timeRange === '1d' ? 'bg-[#1f2433] text-white' : 'text-[#9ca3af] hover:text-white'}`}>
            1d
          </button>
          <div className="w-[1px] h-4 bg-[#232736]" />
          <button className="p-1.5 text-[#9ca3af] hover:text-white rounded-lg transition">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex border-b border-[#1b1e29] space-x-8 overflow-x-auto">
        <button onClick={() => setResourceTab('requests')} className={`pb-3 text-sm font-medium border-b-2 transition whitespace-nowrap ${resourceTab === 'requests' ? 'border-[#f02e65] text-white' : 'border-transparent text-[#9ca3af] hover:text-white'}`}>
          Requests
        </button>
        <button onClick={() => setResourceTab('bandwidth')} className={`pb-3 text-sm font-medium border-b-2 transition whitespace-nowrap ${resourceTab === 'bandwidth' ? 'border-[#f02e65] text-white' : 'border-transparent text-[#9ca3af] hover:text-white'}`}>
          Bandwidth
        </button>
        <button onClick={() => setResourceTab('compute')} className={`pb-3 text-sm font-medium border-b-2 transition whitespace-nowrap ${resourceTab === 'compute' ? 'border-[#f02e65] text-white' : 'border-transparent text-[#9ca3af] hover:text-white'}`}>
          Compute
        </button>
        <button onClick={() => setResourceTab('realtime')} className={`pb-3 text-sm font-medium border-b-2 transition whitespace-nowrap ${resourceTab === 'realtime' ? 'border-[#f02e65] text-white' : 'border-transparent text-[#9ca3af] hover:text-white'}`}>
          Realtime
        </button>
        <button onClick={() => setResourceTab('webhooks')} className={`pb-3 text-sm font-medium border-b-2 transition whitespace-nowrap ${resourceTab === 'webhooks' ? 'border-[#f02e65] text-white' : 'border-transparent text-[#9ca3af] hover:text-white'}`}>
          Webhooks
        </button>
      </div>

      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6 space-y-6">
        <h2 className="text-lg font-bold text-white capitalize">{resourceTab} over time</h2>
        <div className="flex items-baseline space-x-3 mt-1">
          <span className="text-3xl font-extrabold text-white">0</span>
          <span className="text-sm font-medium text-[#9ca3af]">{resourceTab}</span>
          <span className="text-xs text-[#6b7280]">0% vs previous period</span>
        </div>
        <div className="h-80 w-full bg-[#08090e] rounded-xl border border-[#1b1e29] relative flex flex-col justify-between p-4 overflow-hidden">
          <div className="absolute inset-0 flex flex-col justify-between p-4 pointer-events-none opacity-20">
            <div className="border-b border-[#232736] w-full" />
            <div className="border-b border-[#232736] w-full" />
            <div className="border-b border-[#232736] w-full" />
            <div className="border-b border-[#232736] w-full" />
          </div>
          <div className="text-xs font-mono text-[#6b7280] z-10">1</div>
          <div className="absolute inset-x-0 bottom-12 h-[2px] bg-gradient-to-r from-transparent via-[#f02e65] to-transparent" />
          <div className="flex justify-between text-[11px] font-mono text-[#6b7280] z-10 pt-2 border-t border-[#1b1e29]">
            <span>16:00</span><span>20:00</span><span>5 Dec</span><span>04:00</span><span>08:00</span><span>12:00</span><span>16:00</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6">
          <h3 className="text-sm font-bold text-white mb-4">Top paths</h3>
          {isLoading ? (<p className="text-center py-8 text-xs text-[#6b7280]">Carregando dados de caminhos...</p>) : paths.length > 0 ? (
            <ul className="text-sm text-[#9ca3af] space-y-1">
              {(() => { const items = []; for (let i = 0; i < Math.min(paths.length, 5); i++) { items.push(<li key={i} className="flex justify-between"><span className="truncate">{paths[i].name}</span><span className="text-right">{paths[i].value}</span></li>); } return items; })()}
            </ul>
          ) : (<p className="text-center py-8 text-xs text-[#6b7280]">Nenhum dado de solicitação disponível para este período.</p>)}
        </div>
        <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-6">
          <h3 className="text-sm font-bold text-white mb-4">Status codes</h3>
          {isLoading ? (<p className="text-center py-8 text-xs text-[#6b7280]">Carregando dados de códigos...</p>) : codes.length > 0 ? (
            <ul className="text-sm text-[#9ca3af] space-y-1">
              {(() => { const items = []; for (let i = 0; i < Math.min(codes.length, 5); i++) { items.push(<li key={i} className="flex justify-between"><span>{codes[i].code}</span><span className="text-right">{codes[i].value}</span></li>); } return items; })()}
            </ul>
          ) : (<p className="text-center py-8 text-xs text-[#6b7280]">Nenhum dado de código de status disponível para este período.</p>)}
        </div>
      </div>
    </div>
  );
}

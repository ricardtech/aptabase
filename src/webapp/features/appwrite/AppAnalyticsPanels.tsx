import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, Globe, Layers, MonitorSmartphone, Radio, Smartphone } from 'lucide-react';
import type { Application } from '@features/apps';
import { getAppCategory } from '@features/apps/app-categories';
import { formatBytes, formatCompact, formatCountry } from './format';

type TopItem = { name?: string; Name?: string; value?: number; Value?: number };
type TopPropItem = {
  stringKey?: string;
  StringKey?: string;
  stringValue?: string;
  StringValue?: string;
  events?: number;
  Events?: number;
  sessions?: number;
  Sessions?: number;
  count?: number;
  Count?: number;
};
type TrafficItem = {
  name?: string;
  Name?: string;
  value?: number;
  Value?: number;
  source?: string;
  Source?: string;
  channel?: string;
  Channel?: string;
  sessions?: number;
  Sessions?: number;
  events?: number;
  Events?: number;
};

export type BandwidthSummary = {
  totalInboundBytes: number;
  totalOutboundBytes: number;
  totalRequests: number;
  series: { period: string; inboundBytes: number; outboundBytes: number; requestsCount: number }[];
  topApps: { appId: string; appName: string; inboundBytes: number; outboundBytes: number; requestsCount: number }[];
};

function normalizeTop(rows?: TopItem[]): { name: string; value: number }[] {
  return (rows ?? [])
    .map((r) => ({
      name: String(r.name ?? r.Name ?? 'Desconhecido') || 'Desconhecido',
      value: Number(r.value ?? r.Value ?? 0),
    }))
    .slice(0, 6);
}

function BarList({
  items,
  emptyMessage,
  formatName,
}: {
  items: { name: string; value: number }[];
  emptyMessage: string;
  formatName?: (name: string) => string;
}) {
  if (items.length === 0) {
    return <p className="text-xs text-[#6b7280] py-6 text-center">{emptyMessage}</p>;
  }
  const maxVal = items.reduce((m, i) => Math.max(m, i.value), 0) || 1;
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li
          key={item.name}
          className="flex items-center justify-between bg-[#151721] rounded-lg px-3 py-2"
        >
          <div className="min-w-0 flex-1">
            <span className="block text-xs text-white truncate">
              {formatName ? formatName(item.name) : item.name}
            </span>
            <span
              className="block h-1 rounded-full bg-[#f02e65]/65 mt-1.5"
              style={{ width: `${Math.max(6, (item.value / maxVal) * 100)}%` }}
            />
          </div>
          <span className="text-[11px] text-[#9ca3af] ml-3 shrink-0">
            {formatCompact(item.value)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function AppAnalyticsPanels({
  app,
  baseQuery,
  bandwidth,
}: {
  app: Application;
  baseQuery: string;
  bandwidth?: BandwidthSummary | null;
}) {
  const category = getAppCategory(app);
  const isMobile = category === 'android';

  const [techTab, setTechTab] = useState<'os' | 'devices' | 'versions'>(isMobile ? 'devices' : 'os');
  const [locTab, setLocTab] = useState<'countries' | 'regions'>('countries');
  const [trafficTab, setTrafficTab] = useState<'channels' | 'sources'>('channels');
  const [eventTab, setEventTab] = useState<'events' | 'props'>('events');

  const { data: topOs } = useQuery<TopItem[]>({
    queryKey: ['appwrite-os', app.id, baseQuery],
    queryFn: async () => {
      const r = await fetch(`/api/_stats/top-operatingsystems?${baseQuery}`);
      return r.ok ? r.json() : [];
    },
  });

  const { data: topDevices } = useQuery<TopItem[]>({
    queryKey: ['appwrite-devices', app.id, baseQuery],
    queryFn: async () => {
      const r = await fetch(`/api/_stats/top-devices?${baseQuery}`);
      return r.ok ? r.json() : [];
    },
  });

  const { data: topVersions } = useQuery<TopItem[]>({
    queryKey: ['appwrite-versions', app.id, baseQuery],
    queryFn: async () => {
      const r = await fetch(`/api/_stats/top-appversions?${baseQuery}`);
      return r.ok ? r.json() : [];
    },
  });

  const { data: topCountries } = useQuery<TopItem[]>({
    queryKey: ['appwrite-countries', app.id, baseQuery],
    queryFn: async () => {
      const r = await fetch(`/api/_stats/top-countries?${baseQuery}`);
      return r.ok ? r.json() : [];
    },
  });

  const { data: topRegions } = useQuery<TopItem[]>({
    queryKey: ['appwrite-regions', app.id, baseQuery],
    queryFn: async () => {
      const r = await fetch(`/api/_stats/top-regions?${baseQuery}`);
      return r.ok ? r.json() : [];
    },
  });

  const { data: topEvents } = useQuery<TopItem[]>({
    queryKey: ['appwrite-events', app.id, baseQuery],
    queryFn: async () => {
      const r = await fetch(`/api/_stats/top-events?${baseQuery}`);
      return r.ok ? r.json() : [];
    },
  });

  const { data: topProps } = useQuery<TopPropItem[]>({
    queryKey: ['appwrite-props', app.id, baseQuery],
    queryFn: async () => {
      const r = await fetch(`/api/_stats/top-props?${baseQuery}`);
      return r.ok ? r.json() : [];
    },
  });

  const { data: trafficSources } = useQuery<TrafficItem[]>({
    queryKey: ['appwrite-traffic', app.id, baseQuery],
    queryFn: async () => {
      const r = await fetch(`/api/_stats/traffic-sources?${baseQuery}`);
      return r.ok ? r.json() : [];
    },
    enabled: !isMobile,
  });

  const techItems =
    techTab === 'os'
      ? normalizeTop(topOs)
      : techTab === 'devices'
        ? normalizeTop(topDevices)
        : normalizeTop(topVersions);

  const locItems = locTab === 'countries' ? normalizeTop(topCountries) : normalizeTop(topRegions);

  const propItems = (topProps ?? [])
    .map((p) => ({
      name: `${p.stringKey ?? p.StringKey ?? 'prop'}: ${p.stringValue ?? p.StringValue ?? '—'}`,
      value: Number(p.events ?? p.Events ?? p.sessions ?? p.Sessions ?? p.count ?? p.Count ?? 0),
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const eventItems = eventTab === 'events' ? normalizeTop(topEvents) : propItems;

  const trafficItems = (() => {
    const map = new Map<string, number>();
    for (const row of trafficSources ?? []) {
      const key =
        trafficTab === 'channels'
          ? String(row.name ?? row.Name ?? row.channel ?? row.Channel ?? 'Direto')
          : String(row.name ?? row.Name ?? row.source ?? row.Source ?? 'direto');
      map.set(
        key,
        (map.get(key) ?? 0) +
          Number(row.value ?? row.Value ?? row.sessions ?? row.Sessions ?? row.events ?? row.Events ?? 0),
      );
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  })();

  const inbound = bandwidth?.totalInboundBytes ?? 0;
  const outbound = bandwidth?.totalOutboundBytes ?? 0;
  const requests = bandwidth?.totalRequests ?? 0;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Linha 1: Perfil específico (Mobile: Instalações/Versões | Web: Fontes de Tráfego) + Banda API */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {isMobile ? (
          <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <Smartphone className="w-4 h-4 text-[#f02e65]" />
                <h2 className="text-sm font-semibold text-white">Instalações &amp; Versões do APK</h2>
              </div>
              <span className="text-[11px] text-[#6b7280]">Versão</span>
            </div>
            <BarList items={normalizeTop(topVersions)} emptyMessage="Nenhuma versão registrada no período." />
          </div>
        ) : (
          <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center space-x-2">
                <Radio className="w-4 h-4 text-[#f02e65]" />
                <h2 className="text-sm font-semibold text-white">Fontes de tráfego</h2>
              </div>
              <div className="flex items-center space-x-1 bg-[#151721] rounded-lg p-0.5 text-[11px]">
                {(['channels', 'sources'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTrafficTab(t)}
                    className={`px-2.5 py-1 rounded-md transition ${
                      trafficTab === t ? 'bg-[#232736] text-white font-medium' : 'text-[#9ca3af] hover:text-white'
                    }`}
                  >
                    {t === 'channels' ? 'Canais' : 'Origens'}
                  </button>
                ))}
              </div>
            </div>
            <BarList items={trafficItems} emptyMessage="Nenhuma origem de tráfego registrada no período." />
          </div>
        )}

        {/* Banda consumida pelo app na API */}
        <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-4 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-white">Consumo de Banda na API</h2>
              <span className="text-[11px] text-[#6b7280]">{formatCompact(requests)} reqs</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-[#151721] rounded-xl p-3">
                <span className="flex items-center space-x-1 text-[11px] text-[#4ade80]">
                  <ArrowDownLeft className="w-3 h-3" />
                  <span>Entrada</span>
                </span>
                <p className="text-base font-bold text-white mt-1">{formatBytes(inbound)}</p>
              </div>
              <div className="bg-[#151721] rounded-xl p-3">
                <span className="flex items-center space-x-1 text-[11px] text-[#f02e65]">
                  <ArrowUpRight className="w-3 h-3" />
                  <span>Saída</span>
                </span>
                <p className="text-base font-bold text-white mt-1">{formatBytes(outbound)}</p>
              </div>
              <div className="bg-[#151721] rounded-xl p-3">
                <span className="text-[11px] text-[#9ca3af]">Total</span>
                <p className="text-base font-bold text-white mt-1">{formatBytes(inbound + outbound)}</p>
              </div>
            </div>
          </div>
          <p className="text-[11px] text-[#6b7280] mt-4">
            Medição real de tráfego HTTP (ingestão SDK/script e consultas deste aplicativo).
          </p>
        </div>
      </div>

      {/* Linha 2: Eventos/Telas/Páginas + Tecnologia */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center space-x-2">
              <Layers className="w-4 h-4 text-[#f02e65]" />
              <h2 className="text-sm font-semibold text-white">
                {isMobile ? 'Eventos & Telas do App' : 'Páginas & Eventos Web'}
              </h2>
            </div>
            <div className="flex items-center space-x-1 bg-[#151721] rounded-lg p-0.5 text-[11px]">
              {(['events', 'props'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setEventTab(t)}
                  className={`px-2.5 py-1 rounded-md transition ${
                    eventTab === t ? 'bg-[#232736] text-white font-medium' : 'text-[#9ca3af] hover:text-white'
                  }`}
                >
                  {t === 'events' ? 'Eventos' : 'Propriedades'}
                </button>
              ))}
            </div>
          </div>
          <BarList
            items={eventItems}
            emptyMessage={eventTab === 'events' ? 'Nenhum evento no período.' : 'Nenhuma propriedade registrada.'}
          />
        </div>

        <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center space-x-2">
              <MonitorSmartphone className="w-4 h-4 text-[#f02e65]" />
              <h2 className="text-sm font-semibold text-white">Tecnologia</h2>
            </div>
            <div className="flex items-center space-x-1 bg-[#151721] rounded-lg p-0.5 text-[11px]">
              {(
                [
                  { id: 'os', label: isMobile ? 'Sistemas' : 'Navegadores / SO' },
                  { id: 'devices', label: 'Dispositivos' },
                  { id: 'versions', label: 'Versões' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTechTab(t.id)}
                  className={`px-2.5 py-1 rounded-md transition ${
                    techTab === t.id ? 'bg-[#232736] text-white font-medium' : 'text-[#9ca3af] hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <BarList items={techItems} emptyMessage="Sem dados de tecnologia no período." />
        </div>
      </div>

      {/* Linha 3: Localizações */}
      <div className="bg-[#0c0e15] rounded-2xl border border-[#1b1e29] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center space-x-2">
            <Globe className="w-4 h-4 text-[#f02e65]" />
            <h2 className="text-sm font-semibold text-white">Localizações</h2>
          </div>
          <div className="flex items-center space-x-1 bg-[#151721] rounded-lg p-0.5 text-[11px]">
            {(['countries', 'regions'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setLocTab(t)}
                className={`px-2.5 py-1 rounded-md transition ${
                  locTab === t ? 'bg-[#232736] text-white font-medium' : 'text-[#9ca3af] hover:text-white'
                }`}
              >
                {t === 'countries' ? 'Países' : 'Regiões'}
              </button>
            ))}
          </div>
        </div>
        <BarList
          items={locItems}
          emptyMessage="Sem dados de localização no período."
          formatName={locTab === 'countries' ? formatCountry : undefined}
        />
      </div>
    </div>
  );
}

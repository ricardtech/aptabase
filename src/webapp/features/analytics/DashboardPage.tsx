import { LazyLoad } from "@components/LazyLoad";
import { Page, PageHeading } from "@components/Page";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@components/Tooltip";
import { useApps, useCurrentApp } from "@features/apps";
import { IconShare } from "@tabler/icons-react";
import { Navigate, useNavigate } from "react-router-dom";
import { useMemo, useEffect } from "react";
import { useTopEventPropsQuery, useTopEventsQuery } from "./useAnalyticsQueries";
import { CurrentFilters } from "./CurrentFilters";
import { AppShareInfo } from "./dashboard/AppShareInfo";
import { CountryWidget } from "./dashboard/CountryWidget";
import { DeviceWidget } from "./dashboard/DeviceWidget";
import { EventWidget } from "./dashboard/EventWidget";
import { OSWidget } from "./dashboard/OSWidget";
import { OnboardingDashboard } from "./dashboard/OnboardingDashboard";
import { TeaserDashboardContainer } from "./dashboard/TeaserDashboardContainer";
import { VersionWidget } from "./dashboard/VersionWidget";
import { SportsWidget } from "./dashboard/SportsWidget";
import { VodMediaWidget } from "./dashboard/VodMediaWidget";
import { hasStreamingTelemetry } from "./dashboard/sports-classifier";
import { RealtimeGaugeCard } from "./dashboard/RealtimeGaugeCard";
import { CriticalErrorsCard } from "./dashboard/CriticalErrorsCard";
import { TrafficSourcesWidget } from "./dashboard/TrafficSourcesWidget";
import { EngagementWidget } from "./dashboard/EngagementWidget";
import { DateFilterContainer } from "./date-filters/DateFilterContainer";
import { MainChartWidget } from "./key_metrics/MainChartWidget";
import { AppLockedContent } from "./locked/AppLockedContent";
import { BuildModeSelector } from "./mode/BuildModeSelector";
import { DebugModeBanner } from "./mode/DebugModeBanner";

Component.displayName = "DashboardPage";

export function Component() {
  const { buildMode } = useApps();
  const app = useCurrentApp();
  const navigate = useNavigate();

  if (!app) return <Navigate to="/" />;
  if (app.lockReason) {
    return (
      <TeaserDashboardContainer app={app}>
        <AppLockedContent reason={app.lockReason} />
      </TeaserDashboardContainer>
    );
  }

  if (!app.hasEvents) return <OnboardingDashboard app={app} />;

  const resetFilters = () => navigate(`/${app.id}/`);
  const props = { appId: app.id, appName: app.name };

  // 1. Consulta compartilhada de propriedades de telemetria (mesma queryKey de SportsWidget/VodMediaWidget)
  const { data: sportsPropsList } = useTopEventPropsQuery(app.id);

  // 2. Consulta compartilhada de eventos de telemetria (mesma queryKey de EventWidget)
  const { data: topEventsList } = useTopEventsQuery(app.id);

  // 3. Limpeza preventiva de chaves residuais de localStorage que contaminavam outros apps
  useEffect(() => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith("aptabase_stream_app_")) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch (_) {}
  }, []);

  // 4. Detecção 100% inteligente baseada na TELEMETRIA do aplicativo e identificação de streaming
  const hasSportsTelemetry = useMemo(
    () => hasStreamingTelemetry(app.name, sportsPropsList, topEventsList),
    [app.name, sportsPropsList, topEventsList],
  );

  const aside = () => {
    if (app.hasOwnership) return null;
    return (
      <TooltipProvider delayDuration={0}>
        <Tooltip>
          <TooltipTrigger>
            <IconShare className="h-4 w-4 text-muted-foreground" />
          </TooltipTrigger>
          <TooltipContent>
            <LazyLoad key="shared-with-me">
              <AppShareInfo appId={app.id} />
            </LazyLoad>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  return (
    <Page title={app.name}>
      {buildMode === "debug" && <DebugModeBanner />}
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <PageHeading title="Painel" aside={aside()} onClick={resetFilters} />
          <div className="flex items-end space-x-2">
            <BuildModeSelector />
            <DateFilterContainer />
          </div>
        </div>
        <div className="flex w-full justify-end">
          <CurrentFilters />
        </div>

        {/* Card de Erros Críticos em destaque (Appwrite-style) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <CriticalErrorsCard appId={app.id} />
        </div>

        {/* Engagement + Fontes de Tráfego (Fase 3) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border p-5 bg-card shadow-sm">
            <h3 className="mb-4 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
              Engajamento
            </h3>
            <EngagementWidget appId={app.id} />
          </div>
          <div className="rounded-xl border border-border p-5 bg-card shadow-sm">
            <TrafficSourcesWidget appId={app.id} />
          </div>
        </div>

        {/* Grade de Cards do Painel */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Gráfico Principal de Eventos (Largura Total) */}
          <div className="md:col-span-2 rounded-xl border border-border p-5 bg-card shadow-sm transition-shadow hover:shadow-md">
            <MainChartWidget {...props} />
          </div>

          {/* 2. Países e Sistemas Operacionais (Linha 1) */}
          <LazyLoad key="country">
            <div className="rounded-xl border border-border p-5 bg-card h-full shadow-sm transition-shadow hover:shadow-md">
              <CountryWidget {...props} />
            </div>
          </LazyLoad>

          <LazyLoad key="os">
            <div className="rounded-xl border border-border p-5 bg-card h-full shadow-sm transition-shadow hover:shadow-md">
              <OSWidget {...props} />
            </div>
          </LazyLoad>

          {/* 3. Dispositivos e Top Esportes (Se houver telemetria esportiva) ou Dispositivos e Eventos (Se for Web/Site) */}
          <LazyLoad key="device">
            <div className="rounded-xl border border-border p-5 bg-card h-full shadow-sm transition-shadow hover:shadow-md">
              <DeviceWidget {...props} />
            </div>
          </LazyLoad>

          {hasSportsTelemetry ? (
            <>
              <LazyLoad key="sports-games">
                <div className="rounded-xl border border-border p-5 bg-card h-full shadow-sm transition-shadow hover:shadow-md">
                  <SportsWidget appId={app.id} />
                </div>
              </LazyLoad>

              <LazyLoad key="vod-media">
                <div className="rounded-xl border border-border p-5 bg-card h-full shadow-sm transition-shadow hover:shadow-md">
                  <VodMediaWidget appId={app.id} />
                </div>
              </LazyLoad>

              {/* 4. Eventos e Versões do App */}
              <LazyLoad key="event">
                <div className="rounded-xl border border-border p-5 bg-card h-full shadow-sm transition-shadow hover:shadow-md">
                  <EventWidget appId={app.id} />
                </div>
              </LazyLoad>

              <LazyLoad key="version">
                <div className="rounded-xl border border-border p-5 bg-card h-full shadow-sm transition-shadow hover:shadow-md">
                  <VersionWidget {...props} />
                </div>
              </LazyLoad>
            </>
          ) : (
            <>
              <LazyLoad key="event">
                <div className="rounded-xl border border-border p-5 bg-card h-full shadow-sm transition-shadow hover:shadow-md">
                  <EventWidget appId={app.id} />
                </div>
              </LazyLoad>

              <LazyLoad key="version">
                <div className="md:col-span-2 rounded-xl border border-border p-5 bg-card h-full shadow-sm transition-shadow hover:shadow-md">
                  <VersionWidget {...props} />
                </div>
              </LazyLoad>
            </>
          )}

          {/* 5. Usuários no Momento (Largura Total) */}
          <div className="md:col-span-2 rounded-xl border border-border p-5 bg-card shadow-sm transition-shadow hover:shadow-md">
            <RealtimeGaugeCard appId={app.id} className="border-0 shadow-none p-0 bg-transparent" />
          </div>
        </div>
      </div>
    </Page>
  );
}

import { EmptyState } from "@components/EmptyState";
import { ErrorState } from "@components/ErrorState";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@components/Tooltip";
import { useApps } from "@features/apps";
import { formatNumber } from "@fns/format-number";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { Link, useSearchParams } from "react-router-dom";
import { dateFilterValuesAtom } from "../../../atoms/date-atoms";
import { type DeviceStatsItem, topDevicesDetailed } from "../query";
import { Device } from "./Device";
import { TopNSkeleton } from "./TopNSkeleton";
import { TopNTitle } from "./TopNTitle";

type Props = {
  appId: string;
};

export function DeviceWidget(props: Props) {
  const { buildMode } = useApps();
  const [searchParams] = useSearchParams();
  const { startDateIso, endDateIso, granularity } = useAtomValue(dateFilterValuesAtom);

  const countryCode = searchParams.get("countryCode") || "";
  const appVersion = searchParams.get("appVersion") || "";
  const eventName = searchParams.get("eventName") || "";
  const osName = searchParams.get("osName") || "";
  const deviceModel = searchParams.get("deviceModel") || "";

  const { isLoading, isError, data, refetch } = useQuery({
    queryKey: [
      "top-devices-detailed",
      buildMode,
      props.appId,
      startDateIso,
      endDateIso,
      countryCode,
      appVersion,
      eventName,
      osName,
      deviceModel,
    ],
    queryFn: () =>
      topDevicesDetailed({
        buildMode,
        appId: props.appId,
        startDate: startDateIso,
        endDate: endDateIso,
        granularity,
        countryCode,
        appVersion,
        eventName,
        osName,
        deviceModel,
      }),
    staleTime: 30000,
    enabled: !!startDateIso && !!endDateIso && !!granularity,
  });

  if (isError) {
    return <ErrorState refetch={refetch} />;
  }

  if (isLoading) {
    return <TopNSkeleton />;
  }

  if (!data || data.length === 0) {
    return <EmptyState />;
  }

  const maxSessions = Math.max(...data.map((item) => item.sessions), 1);

  return (
    <>
      <div className="flex w-full flex-row justify-between items-end">
        {deviceModel ? (
          <TopNTitle backProperty="deviceModel">
            <Device name={deviceModel} />
          </TopNTitle>
        ) : (
          <TopNTitle>Dispositivos</TopNTitle>
        )}
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipContent className="max-w-xs text-xs leading-relaxed">
              Modelos agrupados com normalização de nome. &quot;Dispositivos&quot; usa o identificador de instalação
              enviado pelo app quando disponível; caso contrário, o hash anônimo diário (IP + user-agent), que pode
              contar o mesmo aparelho mais de uma vez em dias diferentes.
            </TooltipContent>
            <TooltipTrigger className="text-muted-foreground text-sm font-normal pr-1">Por modelo</TooltipTrigger>
          </Tooltip>
        </TooltipProvider>
      </div>

      <div className="grid text-sm mt-2 max-h-[22rem] overflow-y-auto pr-1">
        <div className="grid grid-cols-[1fr_4rem_4rem_4rem] gap-2 border-b border-border pb-1 text-xs text-muted-foreground">
          <span />
          <ColumnHeader label="Dispositivos" tooltip="Estimativa de aparelhos únicos." />
          <ColumnHeader label="Sessões" tooltip="Sessões distintas. Cada abertura do app pode criar uma nova sessão." />
          <ColumnHeader label="Eventos" tooltip="Total de eventos recebidos." />
        </div>
        {data.map((item) => (
          <DeviceRow
            key={item.name}
            item={item}
            maxSessions={maxSessions}
            searchParamKey={deviceModel ? undefined : "deviceModel"}
          />
        ))}
      </div>
    </>
  );
}

function ColumnHeader(props: { label: string; tooltip: string }) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipContent className="max-w-xs text-xs">{props.tooltip}</TooltipContent>
        <TooltipTrigger className="text-right font-medium text-muted-foreground">{props.label}</TooltipTrigger>
      </Tooltip>
    </TooltipProvider>
  );
}

function DeviceRow(props: { item: DeviceStatsItem; maxSessions: number; searchParamKey?: string }) {
  const content = (
    <div className="grid grid-cols-[1fr_4rem_4rem_4rem] gap-2 items-center py-2 relative group">
      <div className="hidden group-hover:block group-hover:bg-accent absolute h-8 origin-left rounded w-full" />
      <div className="relative z-10 min-w-0">
        <Device name={props.item.name} />
      </div>
      <span className="relative z-10 text-right tabular-nums">{formatNumber(props.item.devices)}</span>
      <div className="relative z-10 text-right tabular-nums">
        <div
          className="absolute inset-y-0 right-0 bg-primary-100 dark:bg-primary-900 rounded transition-all"
          style={{ width: `${Math.min(props.item.sessions / props.maxSessions, 1) * 100}%` }}
        />
        <span className="relative">{formatNumber(props.item.sessions)}</span>
      </div>
      <span className="relative z-10 text-right tabular-nums">{formatNumber(props.item.events)}</span>
    </div>
  );

  if (!props.searchParamKey) {
    return content;
  }

  const targetUrl = new URL(window.location.href);
  targetUrl.searchParams.set(props.searchParamKey, props.item.name);

  return (
    <Link to={targetUrl.toString()} preventScrollReset={true}>
      {content}
    </Link>
  );
}

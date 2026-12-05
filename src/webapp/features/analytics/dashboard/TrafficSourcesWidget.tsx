import type { QueryParams, TrafficSourceItem } from "../query";
import { trafficSources } from "../query";
import { useApps } from "@features/apps";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useSearchParams } from "react-router-dom";
import { dateFilterValuesAtom } from "../../../atoms/date-atoms";
import { ErrorState } from "@components/ErrorState";
import { LoadingState } from "@components/LoadingState";
import { TopNChart } from "./TopNChart";

/**
 * Fase 3: Fontes de Tráfego no estilo Appwrite ("Traffic sources").
 * Usa o endpoint /_stats/traffic-sources (Referrer persistido em string_props).
 * Retrocompatível: eventos sem Referrer entram como "Direto".
 */
export function TrafficSourcesWidget({ appId }: { appId: string }) {
  const { buildMode } = useApps();
  const [searchParams] = useSearchParams();
  const { startDateIso, endDateIso, granularity } = useAtomValue(dateFilterValuesAtom);

  const countryCode = searchParams.get("countryCode") || "";
  const appVersion = searchParams.get("appVersion") || "";
  const eventName = searchParams.get("eventName") || "";
  const osName = searchParams.get("osName") || "";
  const deviceModel = searchParams.get("deviceModel") || "";

  const { isLoading, isError, data } = useQuery({
    queryKey: ["traffic-sources", buildMode, appId, startDateIso, endDateIso, countryCode, appVersion, eventName, osName, deviceModel],
    queryFn: () =>
      trafficSources({
        buildMode,
        appId,
        startDate: startDateIso,
        endDate: endDateIso,
        granularity,
        countryCode,
        appVersion,
        eventName,
        osName,
        deviceModel,
      } as QueryParams),
    staleTime: 30_000,
    enabled: !!startDateIso && !!endDateIso && !!granularity,
  });

  if (isLoading) return <LoadingState />;
  if (isError) return <ErrorState />;

  const items = (data || []).map((row: TrafficSourceItem) => ({ name: row.name, value: row.value }));

  return (
    <TopNChart
      items={items}
      isLoading={isLoading}
      id="traffic-sources"
      title="Fontes de Tráfego"
      defaultFormat="percentage"
      valueLabel="Sessões"
    />
  );
}

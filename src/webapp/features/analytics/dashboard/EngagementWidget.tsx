import { useApps } from "@features/apps";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useSearchParams } from "react-router-dom";
import { dateFilterValuesAtom } from "../../../atoms/date-atoms";
import { engagement } from "../query";
import { IconActivity, IconEye, IconRepeat } from "@tabler/icons-react";

/**
 * Fase 3: Engajamento no estilo Appwrite (visualizações por visita, taxa de rejeição).
 * Usa dados já existentes — nenhum campo novo no ClickHouse.
 */
export function EngagementWidget({ appId }: { appId: string }) {
  const { buildMode } = useApps();
  const [searchParams] = useSearchParams();
  const { startDateIso, endDateIso, granularity } = useAtomValue(dateFilterValuesAtom);

  const countryCode = searchParams.get("countryCode") || "";
  const appVersion = searchParams.get("appVersion") || "";
  const eventName = searchParams.get("eventName") || "";
  const osName = searchParams.get("osName") || "";
  const deviceModel = searchParams.get("deviceModel") || "";

  const { data, isLoading } = useQuery({
    queryKey: ["engagement", buildMode, appId, startDateIso, endDateIso, countryCode, appVersion, eventName, osName, deviceModel],
    queryFn: () =>
      engagement({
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
      }),
    staleTime: 30_000,
    enabled: !!startDateIso && !!endDateIso && !!granularity,
  });

  const stats = data ?? { sessions: 0, events: 0, bouncedSessions: 0, viewsPerVisit: 0, bounceRate: 0 };

  const metrics = [
    {
      label: "Views / Visita",
      value: isLoading ? "—" : stats.viewsPerVisit.toFixed(2),
      icon: IconEye,
      color: "text-primary",
    },
    {
      label: "Taxa de Rejeição",
      value: isLoading ? "—" : `${stats.bounceRate.toFixed(1)}%`,
      icon: IconRepeat,
      color: stats.bounceRate > 50 ? "text-warning" : "text-success",
    },
    {
      label: "Sessões",
      value: isLoading ? "—" : stats.sessions.toLocaleString("pt-BR"),
      icon: IconActivity,
      color: "text-foreground",
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-3">
      {metrics.map((m) => (
        <div key={m.label} className="rounded-lg border border-border bg-muted/30 px-3 py-3">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
            <m.icon size={13} strokeWidth={2} />
            <span className="truncate">{m.label}</span>
          </div>
          <div className={`mt-1.5 text-xl font-semibold tabular-nums ${m.color}`}>{m.value}</div>
        </div>
      ))}
    </div>
  );
}

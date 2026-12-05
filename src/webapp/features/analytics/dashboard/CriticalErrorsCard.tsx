import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useSearchParams } from "react-router-dom";
import { dateFilterValuesAtom } from "../../../atoms/date-atoms";
import { IconAlertTriangle, IconArrowRight } from "@tabler/icons-react";
import { useNavigate } from "react-router-dom";

type ErrorsResponse = {
  errors: Array<{ severity: string; errorMessage: string }>;
  pagination: { total: number };
};

async function fetchCriticalCount(
  appId: string,
  startDate?: string,
  endDate?: string,
): Promise<number> {
  const params = new URLSearchParams({
    appId,
    offset: "0",
    limit: "1",
    severity: "fatal",
  });
  if (startDate) params.append("startDate", startDate);
  if (endDate) params.append("endDate", endDate);

  const response = await fetch(`/api/v0/apps/${appId}/errors?${params.toString()}`);
  if (!response.ok) return 0;
  const data = (await response.json()) as ErrorsResponse;
  return data.pagination?.total ?? 0;
}

/**
 * Card de Erros Críticos em destaque (foco do ecossistema Ricard Tech).
 * Usa exclusivamente a API já existente — nenhum servidor novo, nenhum contrato alterado.
 */
export function CriticalErrorsCard({ appId }: { appId: string }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { startDateIso, endDateIso } = useAtomValue(dateFilterValuesAtom);

  const { data: count = 0, isLoading } = useQuery({
    queryKey: ["critical-errors-count", appId, startDateIso, endDateIso, searchParams.toString()],
    queryFn: () => fetchCriticalCount(appId, startDateIso, endDateIso),
    staleTime: 30_000,
    enabled: !!appId,
  });

  const hasCritical = count > 0;

  return (
    <button
      type="button"
      onClick={() => navigate(`/${appId}/errors?severity=fatal`)}
      className={`relative w-full rounded-xl border p-5 text-left shadow-sm transition-all hover:shadow-md ${
        hasCritical
          ? "border-red-500/40 bg-red-500/5 hover:border-red-500/60"
          : "border-border bg-card hover:border-primary/40"
      }`}
    >
      <div className="flex items-start justify-between">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
            Erros Críticos
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className={`text-3xl font-semibold tabular-nums ${hasCritical ? "text-red-500" : ""}`}>
              {isLoading ? "—" : count}
            </span>
            <span className="text-xs text-muted-foreground">fatais no período</span>
          </div>
        </div>
        <span
          className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${
            hasCritical ? "bg-red-500/15 text-red-500" : "bg-muted text-muted-foreground"
          }`}
        >
          <IconAlertTriangle size={20} strokeWidth={1.9} />
        </span>
      </div>
      <div className="mt-3 flex items-center gap-1 text-xs font-medium text-primary">
        Ver detalhes <IconArrowRight size={14} />
      </div>
    </button>
  );
}

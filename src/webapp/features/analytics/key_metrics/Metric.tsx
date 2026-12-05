import { GrowthIndicator } from "@components/GrowthIndicator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@components/Tooltip";
import { formatNumber } from "@fns/format-number";
import { twJoin, twMerge } from "tailwind-merge";

type Props = {
  label: string;
  current: number;
  previous?: number;
  active?: boolean;
  activeClassName?: string;
  onClick?: VoidFunction;
  format: "duration" | "number";
};

export function Metric(props: Props) {
  const Container = props.onClick ? "button" : "div";

  const TooltipOnOverflow = (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipContent>{props.current}</TooltipContent>
        <TooltipTrigger>{formatNumber(props.current, props.format)}</TooltipTrigger>
      </Tooltip>
    </TooltipProvider>
  );

  return (
    <Container
      className={twJoin(
        "relative flex flex-col items-start text-left rounded-xl border border-border bg-card px-5 py-4 shadow-sm transition-all",
        props.onClick && "hover:shadow-md hover:border-primary/40 cursor-pointer",
        props.active && "border-primary/60 ring-1 ring-primary/20",
      )}
      onClick={props.onClick}
    >
      {/* Rótulo small uppercase estilo Appwrite */}
      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
        {props.label}
      </span>

      {/* Número grande */}
      <div className="mt-1 text-3xl font-semibold tracking-tight tabular-nums w-full">
        {props.format === "number" && props.current >= 1e3
          ? TooltipOnOverflow
          : formatNumber(props.current, props.format)}
      </div>

      {/* Barra de ativa rosa no topo (Appwrite) */}
      <div
        className={twMerge(
          "absolute top-0 left-5 right-5 h-0.5 rounded-full bg-primary transition-opacity",
          !props.active && "opacity-0",
        )}
      />

      <GrowthIndicator
        className="mt-2 text-xs"
        current={props.current}
        previous={props.previous}
        previousFormatted={`${formatNumber(props.previous ?? 0, props.format)} ${props.label.toLowerCase()}`}
      />
    </Container>
  );
}

import { OSIcon } from "@features/analytics/dashboard/icons/os";
import { CountryFlag, CountryName } from "@features/geo";
import { formatTime } from "@fns/format-date";
import { formatNumber } from "@fns/format-number";
import { IconClick, IconClock, IconDevices, IconUser } from "@tabler/icons-react";
import type { LiveRecentSession } from "../query";

type Props = {
  appId: string;
  session: LiveRecentSession;
};

export function SessionHeaderCard(props: Props) {
  const { eventsCount, startedAt, duration, appVersion, countryCode, osName, osVersion, regionName, deviceModel } =
    props.session;
  const displayName = props.session.userName?.trim() || props.session.id;

  return (
    <div className="text-sm flex flex-col gap-1 p-2">
      <div className="flex items-center gap-4">
        <div className="text-base font-semibold truncate max-w-full text-primary">{displayName}</div>
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1 min-w-[8rem]">
          <IconDevices className="text-muted-foreground h-4 w-4" />
          <span>Versão {appVersion}</span>
        </div>
        <div className="flex items-center gap-1">
          <IconClick className="text-muted-foreground h-4 w-4" />
          <span>{eventsCount} eventos</span>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1 min-w-[8rem]">
          <IconUser className="text-muted-foreground h-4 w-4" />
          <span className="tabular-nums">{formatTime(startedAt)}</span>
        </div>
        <div className="flex items-center gap-1">
          <IconClock className="text-muted-foreground h-4 w-4" />
          <span className="tabular-nums">{formatNumber(duration, "duration")}</span>
        </div>
      </div>
      <div className="flex gap-1 items-center">
        <CountryFlag countryCode={countryCode} size="sm" />
        <div>
          {regionName && <span>{regionName} · </span>} <CountryName countryCode={countryCode} />
        </div>
      </div>
      <div className="flex gap-1 items-center">
        <OSIcon name={osName} className="h-4 w-4" />
        <div>
          {osName} {osVersion}
        </div>
      </div>
      {deviceModel && (
        <div className="flex gap-1 items-center">
          <IconDevices className="text-muted-foreground h-4 w-4" />
          <div className="truncate">{deviceModel}</div>
        </div>
      )}
    </div>
  );
}

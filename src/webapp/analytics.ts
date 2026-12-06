import { init } from "@aptabase/web";
import { isDevelopment, region } from "./features/env";

const devAppKey = "A-DEV-0000000000";
const appKeys: { [host: string]: string } = {
  us: "A-US-9580647299",
  eu: "A-EU-2458276968",
};

// Em desenvolvimento o SDK envia para `https://localhost`, o que gera
// ERR_SSL_PROTOCOL_ERROR no console. A telemetria de dev passa a ser opt-in.
const devTelemetryEnabled = import.meta.env.VITE_APTABASE_DEV_TELEMETRY === "1";

const appKey = region
  ? appKeys[region]
  : isDevelopment && devTelemetryEnabled
    ? devAppKey
    : undefined;

export function initAnalytics() {
  if (!appKey) return;

  init(appKey, {
    appVersion: import.meta.env.APP_VERSION,
    isDebug: isDevelopment,
  });
}

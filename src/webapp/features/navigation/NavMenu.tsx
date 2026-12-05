import { useCurrentApp } from "@features/apps";
import { isSupportEnabled } from "@features/env";
import { SupportNavCategory } from "@features/support";
import {
  IconActivityHeartbeat,
  IconAlertTriangle,
  IconCloudDownload,
  IconCode,
  IconFilter,
  IconGraph,
  IconLayoutGrid,
  IconSettings,
  IconUsers,
} from "@tabler/icons-react";
import { useLocation } from "react-router-dom";
import { NavCategory } from "./NavCategory";
import { NavItem } from "./NavItem";

export function NavMenu(props: { onNavigation?: VoidFunction }) {
  const currentApp = useCurrentApp();
  const location = useLocation();

  return (
    <div className="flex flex-col h-full justify-between">
      <div className="space-y-6">
        <NavCategory>
          <NavItem
            label="Início"
            href="/"
            icon={IconLayoutGrid}
            onNavigation={props.onNavigation}
          />
        </NavCategory>
        <NavCategory title="Observabilidade">
          <NavItem
            label="Analytics"
            disabled={!currentApp}
            href={`/${currentApp?.id}/analytics`}
            icon={IconGraph}
            onNavigation={props.onNavigation}
          />
          <NavItem
            label="Activity"
            disabled={!currentApp || !!currentApp.lockReason}
            href={`/${currentApp?.id}/activity`}
            icon={IconActivityHeartbeat}
            onNavigation={props.onNavigation}
          />
          <NavItem
            label="Usage"
            disabled={!currentApp || !!currentApp.lockReason}
            href={`/${currentApp?.id}/usage`}
            icon={IconGraph}
            onNavigation={props.onNavigation}
          />
          <NavItem
            label="Monitores"
            disabled={!currentApp || !!currentApp.lockReason}
            href={`/${currentApp?.id}/monitors`}
            icon={IconGraph}
            onNavigation={props.onNavigation}
          />
        </NavCategory>
        <NavCategory title="Aplicativo">
          <NavItem
            label="Painel"
            disabled={!currentApp}
            href={`/${currentApp?.id}/`}
            icon={IconLayoutGrid}
            onNavigation={props.onNavigation}
          />
          <NavItem
            label="Visualização ao Vivo"
            disabled={!currentApp || !!currentApp.lockReason}
            href={`/${currentApp?.id}/live`}
            icon={IconActivityHeartbeat}
            onNavigation={props.onNavigation}
          />
          <NavItem
            label="Usuários e Sessões"
            disabled={!currentApp || !!currentApp.lockReason}
            href={`/${currentApp?.id}/sessions${location.search}`}
            icon={IconUsers}
            onNavigation={props.onNavigation}
          />
          <NavItem
            label="Funis de Conversão"
            disabled={!currentApp || !!currentApp.lockReason}
            href={`/${currentApp?.id}/funnels`}
            icon={IconFilter}
            onNavigation={props.onNavigation}
          />
          <NavItem
            label="Erros e Falhas"
            disabled={!currentApp || !!currentApp.lockReason}
            href={`/${currentApp?.id}/errors`}
            icon={IconAlertTriangle}
            onNavigation={props.onNavigation}
          />
          <NavItem
            label="Exportar"
            disabled={!currentApp || !!currentApp.lockReason}
            href={`/${currentApp?.id}/export`}
            icon={IconCloudDownload}
            onNavigation={props.onNavigation}
          />
          <NavItem
            label="Instruções"
            disabled={!currentApp}
            href={`/${currentApp?.id}/instructions`}
            icon={IconCode}
            onNavigation={props.onNavigation}
          />
          <NavItem
            label="Configurações"
            disabled={!currentApp || !currentApp.hasOwnership}
            disabledReason={
              currentApp && !currentApp.hasOwnership ? "Configurações disponíveis apenas para proprietários do aplicativo" : undefined
            }
            href={`/${currentApp?.id}/settings`}
            icon={IconSettings}
            onNavigation={props.onNavigation}
          />
        </NavCategory>
        {isSupportEnabled && <SupportNavCategory />}
      </div>
    </div>
  );
}

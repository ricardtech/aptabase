import { LoadingState } from "@components/LoadingState";
import { useLocalStorage } from "@hooks/use-localstorage";
import { useQuery } from "@tanstack/react-query";
import { createContext, useContext } from "react";
import { Navigate, useLocation, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Application, createApp, deleteApp, listApps, updateApp } from "./apps";
import { OwnershipTransferStartupCheck } from "./OwnershipTransferStartupCheck";

type Props = {
  children: React.ReactNode;
};

export type BuildMode = "debug" | "release";

type AppsContextType = {
  apps: Application[];
  buildMode: BuildMode;
  createApp: (name: string) => Promise<Application>;
  deleteApp: (appId: string) => Promise<void>;
  updateApp: (appId: string, name: string, icon: string) => Promise<Application>;
  refetchApps: () => Promise<void>;
  switchBuildMode: (mode: BuildMode) => void;
};

const AppsContext = createContext<AppsContextType | undefined>(undefined);

export function AppsProvider(props: Props) {
  const location = useLocation();
  const [buildMode, setBuildMode] = useLocalStorage<BuildMode>("buildmode", "release");

  const { isLoading, isError, error, data, refetch } = useQuery({ queryKey: ["apps"], queryFn: listApps });

  const createAppAndRefresh = async (name: string): Promise<Application> => {
    const app = await createApp(name);
    toast(`O aplicativo ${name} foi criado. 🎉`);
    await refetch();
    return app;
  };

  const deleteAppAndRefresh = async (appId: string): Promise<void> => {
    await deleteApp(appId);
    await refetch();
  };

  const updateAppAndRefresh = async (appId: string, name: string, icon: string): Promise<Application> => {
    const app = await updateApp(appId, name, icon);
    toast(`O aplicativo ${name} foi atualizado com sucesso.`);
    await refetch();
    return app;
  };

  const refetchApps = async () => {
    await refetch();
  };

  if (isLoading) return <LoadingState size="lg" color="primary" delay={0} />;

  // Se a lista de apps falhar (API fora, 5xx, sessão expirada), não derruba o
  // console inteiro: o shell carrega com a lista vazia e cada página exibe seu
  // próprio estado vazio/erro.
  if (isError) {
    console.error("Falha ao carregar a lista de aplicativos:", error);
  }

  const switchBuildMode = (mode: BuildMode) => {
    setBuildMode(mode);
  };

  return (
    <AppsContext.Provider
      value={{
        apps: data || [],
        buildMode,
        createApp: createAppAndRefresh,
        deleteApp: deleteAppAndRefresh,
        updateApp: updateAppAndRefresh,
        refetchApps,
        switchBuildMode,
      }}
    >
      <OwnershipTransferStartupCheck />
      {props.children}
    </AppsContext.Provider>
  );
}

export function useApps() {
  const context = useContext(AppsContext);
  if (!context) {
    throw new Error("useApps must be used within a AppsProvider");
  }
  return context;
}

export function useCurrentApp() {
  const { apps } = useApps();
  const params = useParams();
  const appId = params.id || params.appId;

  // Sem app na URL (ex.: logo após o login, em "/"), assume o primeiro app da
  // lista para que o painel já abra com dados em vez de ficar em "Selecione um App".
  if (!appId) return apps[0];

  return apps.find((app) => app.id === appId) ?? apps[0];
}

import { Application, useApps, useCurrentApp } from ".";
import { CATEGORY_META, groupAppsByCategory } from "./app-categories";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@components/Dialog";
import { Listbox, Transition } from "@headlessui/react";
import { Fragment, useState } from "react";
import { IconLayoutGrid, IconPlus, IconSelector } from "@tabler/icons-react";
import { useNavigate } from "react-router-dom";
import { AppIcon } from "./AppIcon";
import { twJoin } from "tailwind-merge";

type OptionProps = {
  value?: Application;
  children: React.ReactNode;
};

function StyledOption(props: OptionProps) {
  return (
    <Listbox.Option
      className={({ active }) =>
        twJoin(
          "relative rounded cursor-pointer select-none p-2 mx-1 text-sm flex items-center space-x-1",
          active && "text-foreground bg-accent"
        )
      }
      value={props.value}
    >
      {props.children}
    </Listbox.Option>
  );
}

const Divider = () => <div className="border-t my-1" />;

/** Cabeçalho de categoria no estilo Appwrite */
const CategoryHeader = ({ label }: { label: string }) => (
  <div className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
    {label}
  </div>
);

export function AppSelector() {
  const { apps, createApp } = useApps();
  const currentApp = useCurrentApp();
  const navigate = useNavigate();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newAppName, setNewAppName] = useState("");
  const [creating, setCreating] = useState(false);

  const onChange = (app: Application | null) => {
    if (app) {
      navigate(`/${app.id}/`);
    } else {
      navigate("/");
    }
  };

  const handleCreateApp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newAppName.trim();
    if (!name || creating) return;

    setCreating(true);
    try {
      const created = await createApp(name);
      setNewAppName("");
      setIsCreateOpen(false);
      navigate(`/${created.id}/`);
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      {apps.length === 0 ? (
        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="flex items-center justify-center space-x-1.5 rounded-md py-1.5 px-2 w-full h-9 text-sm font-medium text-[#f02e65] hover:bg-[#f02e65]/10 transition"
        >
          <IconPlus className="w-4 h-4 shrink-0" />
          <span>Adicionar app</span>
        </button>
      ) : (
        <Listbox value={currentApp ?? null} onChange={onChange}>
          {({ open }) => (
            <div className="relative w-full h-9">
              <Listbox.Button className="relative flex items-center space-x-2 rounded-md py-1.5 text-left hover:bg-accent px-2 w-full">
                {currentApp ? (
                  <AppIcon className="w-5 h-5" iconPath={currentApp.iconPath} />
                ) : (
                  <div className="w-5 h-5 rounded bg-[#f02e65]/15 text-[#f02e65] flex items-center justify-center shrink-0">
                    <IconLayoutGrid className="w-3.5 h-3.5" />
                  </div>
                )}
                <div className="flex items-center justify-between truncate w-full">
                  <span className="block truncate text-sm font-medium">
                    {currentApp?.name ?? "Todos os Aplicativos"}
                  </span>
                  <div className="w-4 h-4 ml-1">
                    <IconSelector strokeWidth={2} className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
              </Listbox.Button>

              <Transition
                show={open}
                as={Fragment}
                leave="transition ease-in duration-100"
                leaveFrom="opacity-100"
                leaveTo="opacity-0"
              >
                <Listbox.Options className="absolute z-20 mt-1 max-h-96 w-64 overflow-auto border rounded-xl bg-popover py-1 shadow-xl text-sm focus-ring">
                  <Listbox.Option
                    className={({ active }) =>
                      twJoin(
                        "relative rounded cursor-pointer select-none p-2 mx-1 text-sm flex items-center space-x-2",
                        active && "text-foreground bg-accent"
                      )
                    }
                    value={null}
                  >
                    <div className="w-5 h-5 rounded bg-[#f02e65]/15 text-[#f02e65] flex items-center justify-center shrink-0">
                      <IconLayoutGrid className="w-3.5 h-3.5" />
                    </div>
                    <span className="block truncate font-medium">Todos os Aplicativos</span>
                  </Listbox.Option>
                  <Divider />
                  {groupAppsByCategory(apps).map((group, index) => (
                    <div key={group.category}>
                      {index > 0 && <Divider />}
                      <CategoryHeader label={CATEGORY_META[group.category].label} />
                      {group.apps.map((app) => (
                        <StyledOption key={app.id} value={app}>
                          <AppIcon className="w-5 h-5 mr-1" iconPath={app.iconPath} />
                          <span className="block truncate">{app.name}</span>
                        </StyledOption>
                      ))}
                    </div>
                  ))}
                  <Divider />
                  <div className="p-1">
                    <button
                      type="button"
                      onClick={() => setIsCreateOpen(true)}
                      className="w-full rounded-lg px-2 py-2 text-sm font-medium text-[#f02e65] hover:bg-[#f02e65]/10 flex items-center space-x-2 transition cursor-pointer"
                    >
                      <IconPlus className="w-4 h-4 shrink-0" />
                      <span>Adicionar app</span>
                    </button>
                  </div>
                </Listbox.Options>
              </Transition>
            </div>
          )}
        </Listbox>
      )}

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="bg-[#0c0e15] border-[#1b1e29] text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adicionar aplicativo</DialogTitle>
            <DialogDescription className="text-[#9ca3af]">
              Crie um novo aplicativo para gerar sua App Key e acompanhar a telemetria isolada.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateApp} className="space-y-4 mt-2">
            <input
              type="text"
              value={newAppName}
              onChange={(e) => setNewAppName(e.target.value)}
              placeholder="Nome do novo aplicativo"
              aria-label="Nome do novo aplicativo"
              autoFocus
              className="w-full h-10 rounded-md border border-[#232736] bg-[#08090e] px-3 text-sm text-white placeholder:text-[#6b7280] focus:outline-none focus:border-[#f02e65]"
            />
            <DialogFooter>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="h-9 px-4 rounded-md border border-[#232736] text-xs font-medium text-[#9ca3af] hover:text-white hover:bg-[#151721] transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creating || newAppName.trim().length === 0}
                className="h-9 px-4 rounded-md bg-[#f02e65] text-white text-xs font-semibold hover:bg-[#d81b52] disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {creating ? "Criando..." : "Criar aplicativo"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

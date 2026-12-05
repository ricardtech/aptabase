import { Application, useApps, useCurrentApp } from ".";
import { CATEGORY_META, groupAppsByCategory } from "./app-categories";
import { Listbox, Transition } from "@headlessui/react";
import { Fragment } from "react";
import { IconSelector } from "@tabler/icons-react";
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
  const { apps } = useApps();
  const currentApp = useCurrentApp();
  const navigate = useNavigate();

  const onChange = (app: Application) => navigate(`/${app.id}/`);

  if (apps.length === 0) {
    return <div className="h-8" />;
  }

  return (
    <Listbox defaultValue={currentApp} onChange={onChange}>
      {({ open }) => (
        <>
          <div className="relative w-full h-9">
            <Listbox.Button className="relative flex items-center space-x-2 rounded-md py-1.5 text-left hover:bg-accent px-2 w-full">
              {currentApp && <AppIcon className="w-5 h-5" iconPath={currentApp.iconPath} />}
              <div className="flex items-center justify-between truncate w-full">
                <span className="block truncate">
                  {currentApp?.name ?? <span className="text-muted-foreground text-sm">Selecione um App</span>}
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
              <Listbox.Options className="absolute z-10 mt-1 max-h-96 w-64 overflow-auto border rounded-xl bg-popover py-1 shadow-xl text-sm focus-ring">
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
              </Listbox.Options>
            </Transition>
          </div>
        </>
      )}
    </Listbox>
  );
}

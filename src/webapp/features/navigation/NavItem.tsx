import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@components/Tooltip";
import { IconInfoCircle, TablerIconsProps } from "@tabler/icons-react";
import { NavLink, useLocation } from "react-router-dom";
import { twMerge } from "tailwind-merge";

type Props = {
  label: string;
  href?: string;
  onClick?: () => void;
  icon: (props: TablerIconsProps) => JSX.Element;
  onNavigation?: VoidFunction;
  disabled?: boolean;
  disabledReason?: string;
};

export function NavItem(props: Props) {
  const location = useLocation();
  // Appwrite-style: cantos arredondados, alto mais generoso e realce rosa no ativo
  const baseClassName = "group flex items-center gap-3 rounded-lg py-2.5 px-3 text-[13px] font-medium transition-colors";

  const content = (
    <>
      <props.icon strokeWidth={1.9} className="h-[18px] w-[18px] flex-shrink-0" />
      <span className="truncate">{props.label}</span>
      {props.disabled && props.disabledReason && (
        <TooltipProvider>
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <IconInfoCircle className="ml-auto h-4 w-4 text-muted-foreground/60" />
            </TooltipTrigger>
            <TooltipContent>
              <p>{props.disabledReason}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
    </>
  );

  // Item ativo: fundo rosa suave + texto rosa (padrão Appwrite)
  const className = twMerge(
    "w-full hover:bg-accent hover:text-accent-foreground",
    props.href === location.pathname && "bg-accent text-accent-foreground font-semibold",
    baseClassName,
  );

  const onButtonClick = () => {
    props.onNavigation?.();
    props.onClick?.();
  };

  return props.disabled ? (
    <span className={twMerge(baseClassName, "text-muted-foreground")}>{content}</span>
  ) : props.href ? (
    <NavLink
      to={props.href}
      className={({ isActive }) => twMerge(className, isActive && "bg-accent")}
      onClick={props.onNavigation}
    >
      {content}
    </NavLink>
  ) : (
    <button onClick={onButtonClick} className={className}>
      {content}
    </button>
  );
}

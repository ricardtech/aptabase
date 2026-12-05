type Props = {
  title?: string;
  children: React.ReactNode;
};

export function NavCategory(props: Props) {
  return (
    <div>
      {props.title && (
        <span className="block text-[10px] font-semibold uppercase tracking-wider ml-3 mb-2 leading-4 text-muted-foreground/70">
          {props.title}
        </span>
      )}
      <nav className="space-y-1">{props.children}</nav>
    </div>
  );
}

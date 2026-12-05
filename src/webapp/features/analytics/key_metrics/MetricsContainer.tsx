type Props = {
  children: React.ReactNode;
};

export function KeyMetricsContainer(props: Props) {
  return (
    <div className="mb-6 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 w-full">
      {props.children}
    </div>
  );
}

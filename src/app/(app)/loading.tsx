export default function Loading() {
  return (
    <div role="status" aria-label="Carregando" className="animate-pulse">
      <div className="mb-2 h-9 w-56 max-w-full rounded-lg bg-surface-2" />
      <div className="mb-7 h-4 w-72 max-w-full rounded-md bg-surface-2" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="h-64 rounded-3xl bg-surface" />
        <div className="h-44 rounded-3xl bg-surface" />
      </div>
    </div>
  );
}

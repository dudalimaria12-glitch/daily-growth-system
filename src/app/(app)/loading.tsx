export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Carregando" className="animate-pulse">
      <div className="mb-2 h-7 w-40 rounded-lg bg-surface-2" />
      <div className="mb-6 h-4 w-64 rounded bg-surface-2" />
      <div className="h-40 rounded-3xl bg-surface-2" />
    </div>
  );
}

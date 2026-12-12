"use client";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-6 text-center">
      <h1 className="font-semibold">Algo deu errado</h1>
      <p className="mt-2 text-sm text-muted">{error.message || "Erro inesperado."}</p>
      <button onClick={reset} className="mt-4 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-on-brand">
        Tentar de novo
      </button>
    </div>
  );
}

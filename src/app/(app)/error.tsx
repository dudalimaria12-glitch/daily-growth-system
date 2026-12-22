"use client";

import { Kite } from "@/components/kite";
import { btnCls } from "@/components/ui";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-3xl bg-surface px-6 py-12 text-center">
      <Kite panels={[]} className="mb-5 w-20 rotate-[32deg] text-danger" />
      <h1 className="font-display text-2xl font-extrabold tracking-tight">Algo deu errado</h1>
      <p className="mt-2 max-w-sm text-sm text-pretty text-muted">{error.message || "A tela não carregou."}</p>
      <button onClick={reset} className={`mt-5 ${btnCls}`}>
        Tentar de novo
      </button>
    </div>
  );
}

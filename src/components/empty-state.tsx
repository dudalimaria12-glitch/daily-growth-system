import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Kite } from "./kite";

/** Tela sem itens: vela pontilhada para "nada ainda", vela cheia para "tudo resolvido". */
export function EmptyState({
  title,
  children,
  stage,
  done = false,
}: {
  /** Aceito por compatibilidade: o desenho agora é sempre a vela. */
  icon?: LucideIcon;
  title: string;
  children?: ReactNode;
  stage?: string;
  done?: boolean;
}) {
  return (
    <section className="flex flex-col items-center rounded-3xl bg-surface px-6 py-12 text-center">
      <Kite panels={done ? undefined : []} className={`mb-5 w-20 -rotate-6 ${done ? "text-kite" : "text-brand"}`} />
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      {children && <div className="mt-1.5 max-w-sm text-sm leading-relaxed text-pretty text-muted">{children}</div>}
      {stage && <p className="mt-4 text-xs text-muted">{stage}</p>}
    </section>
  );
}

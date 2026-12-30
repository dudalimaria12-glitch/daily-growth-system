import type { ReactNode } from "react";
import { Pencil, Plus } from "lucide-react";

/* Peças das telas em formato de planilha (gastos fixos, contas, dívidas, plantões). */

/** Botão curto de "já resolvi" no fim de cada linha. */
export const doneBtnCls =
  "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-brand-soft px-2.5 text-sm font-semibold text-brand transition-colors hover:bg-brand hover:text-on-brand disabled:opacity-55";

/** Cabeçalho de "planilha": só aparece quando as colunas cabem; no celular cada linha vira um cartão. */
export function SheetHead({ cols, children }: { cols: string; children: ReactNode }) {
  return <div className={`hidden gap-3 border-b border-line pb-2 text-xs font-semibold text-muted @3xl:grid ${cols}`}>{children}</div>;
}

export function SheetFoot({ cols, children }: { cols: string; children: ReactNode }) {
  return <div className={`flex flex-wrap items-center justify-between gap-3 border-t border-field pt-3 text-sm font-bold @3xl:grid ${cols}`}>{children}</div>;
}

/** Lápis que abre o painel de edição embaixo da linha (a linha precisa de "group/row"). */
export function EditToggle({ title, label }: { title: string; label?: string }) {
  return (
    <details className="edit-toggle">
      <summary
        title={title}
        aria-label={title}
        className="flex min-h-[40px] min-w-[40px] cursor-pointer list-none items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-fg in-open:bg-brand-soft in-open:text-brand"
      >
        <Pencil size={15} aria-hidden />
        {label && <span className="@3xl:hidden">{label}</span>}
      </summary>
    </details>
  );
}

export function EditPanel({ children }: { children: ReactNode }) {
  return <div className="col-span-full mt-1 mb-2 hidden rounded-xl bg-bg p-3 group-has-[.edit-toggle[open]]/row:block sm:p-4">{children}</div>;
}

export function NewBlock({ label, open, children }: { label: string; open: boolean; children: ReactNode }) {
  return (
    <details className="group mt-4 border-t border-line pt-3" open={open}>
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-brand marker:hidden">
        <Plus size={18} aria-hidden className="transition-transform group-open:rotate-45" />
        {label}
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";

export const inputCls =
  "w-full min-w-0 rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none placeholder:text-muted focus:border-brand";
export const labelCls = "grid gap-1 text-xs font-medium text-muted";
export const btnCls =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-sm font-medium text-on-brand transition hover:opacity-90 disabled:opacity-50";
export const btnGhostCls =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-line px-3 py-2 text-sm text-fg transition hover:bg-surface-2 disabled:opacity-50";
export const iconBtnCls =
  "grid size-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-fg";

export function Card({
  title,
  action,
  children,
  className = "",
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-line bg-surface p-4 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`${labelCls} ${className}`}>
      {label}
      {children}
    </label>
  );
}

export function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "brand" | "danger" | "ok" }) {
  const tones = {
    muted: "bg-surface-2 text-muted",
    brand: "bg-brand-soft text-brand",
    danger: "bg-danger-soft text-danger",
    ok: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  };
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>{children}</span>;
}

export function Progress({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-brand" style={{ width: `${v}%` }} />
      </div>
      <span className="w-9 text-right text-xs tabular-nums text-muted">{v}%</span>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-sm text-muted">{children}</p>;
}

export function Tabs({ items, current }: { items: { href: string; label: string; value: string }[]; current: string }) {
  return (
    <nav className="mb-4 flex gap-1 overflow-x-auto rounded-2xl bg-surface-2 p-1 text-sm">
      {items.map((it) => (
        <Link
          key={it.value}
          href={it.href}
          aria-current={it.value === current ? "page" : undefined}
          className={[
            "whitespace-nowrap rounded-xl px-3 py-1.5",
            it.value === current ? "bg-surface font-medium text-fg shadow-sm" : "text-muted hover:text-fg",
          ].join(" ")}
        >
          {it.label}
        </Link>
      ))}
    </nav>
  );
}

/** Bloco que abre e fecha sem JavaScript (usado para formulários de edição). */
export function Disclosure({ summary, children, open = false }: { summary: ReactNode; children: ReactNode; open?: boolean }) {
  return (
    <details className="group rounded-xl border border-line bg-surface" open={open}>
      <summary className="cursor-pointer list-none px-3 py-2 text-sm font-medium text-brand marker:hidden">
        <span className="group-open:hidden">+ </span>
        <span className="hidden group-open:inline">− </span>
        {summary}
      </summary>
      <div className="border-t border-line p-3">{children}</div>
    </details>
  );
}

export function Options<T extends Record<string, string>>({ map, empty }: { map: T; empty?: string }) {
  return (
    <>
      {empty !== undefined && <option value="">{empty}</option>}
      {Object.entries(map).map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </>
  );
}

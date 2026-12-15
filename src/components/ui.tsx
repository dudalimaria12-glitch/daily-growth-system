import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/* Peças visuais compartilhadas pelo app inteiro. Mudar aqui muda todas as telas. */

export const inputCls =
  "w-full min-w-0 min-h-10 rounded-xl border border-line bg-bg/60 px-3 py-2 text-sm outline-none transition placeholder:text-muted/80 hover:border-muted/40 focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/10";
export const labelCls = "grid gap-1.5 text-xs font-semibold text-muted";
export const btnCls =
  "inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";
export const btnGhostCls =
  "inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-fg transition hover:border-muted/40 hover:bg-surface-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";
export const iconBtnCls =
  "grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-fg";

export function Card({
  title,
  action,
  children,
  className = "",
  eyebrow,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  eyebrow?: ReactNode;
}) {
  return (
    <section className={`rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5 ${className}`}>
      {(title || action || eyebrow) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {eyebrow && <p className="mb-0.5 text-[11px] font-semibold tracking-wider text-muted uppercase">{eyebrow}</p>}
            {title && <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, children, className = "", hint }: { label: string; children: ReactNode; className?: string; hint?: ReactNode }) {
  return (
    <label className={`${labelCls} ${className}`}>
      {label}
      {children}
      {hint && <span className="text-[11px] font-normal text-muted">{hint}</span>}
    </label>
  );
}

export type Tone = "muted" | "brand" | "danger" | "ok" | "warn";

export function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: Tone }) {
  const tones: Record<Tone, string> = {
    muted: "bg-surface-2 text-muted",
    brand: "bg-brand-soft text-brand",
    danger: "bg-danger-soft text-danger",
    ok: "bg-ok-soft text-ok",
    warn: "bg-warn-soft text-warn",
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Progress({ value, tone = "brand", label = true }: { value: number; tone?: "brand" | "ok" | "danger" | "warn"; label?: boolean }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const bar = { brand: "bg-brand", ok: "bg-ok", danger: "bg-danger", warn: "bg-warn" }[tone];
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full rounded-full ${bar} transition-[width] duration-500`} style={{ width: `${v}%` }} />
      </div>
      {label && <span className="w-9 text-right text-xs font-medium tabular-nums text-muted">{v}%</span>}
    </div>
  );
}

/** Número em destaque (KPI). */
export function Stat({
  label,
  value,
  tone,
  hint,
  icon: Icon,
  href,
}: {
  label: string;
  value: ReactNode;
  tone?: "ok" | "danger" | "warn" | "brand";
  hint?: ReactNode;
  icon?: LucideIcon;
  href?: string;
}) {
  const color = tone === "ok" ? "text-ok" : tone === "danger" ? "text-danger" : tone === "warn" ? "text-warn" : tone === "brand" ? "text-brand" : "";
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">{label}</p>
        {Icon && <Icon aria-hidden size={16} className="text-muted" />}
      </div>
      <p className={`mt-1.5 truncate text-xl font-semibold tracking-tight tabular-nums sm:text-2xl ${color}`}>{value}</p>
      {hint && <p className="mt-0.5 truncate text-xs text-muted">{hint}</p>}
    </>
  );
  const cls = "block min-w-0 rounded-2xl border border-line bg-surface p-3.5 shadow-card sm:p-4";
  return href ? (
    <Link href={href} className={`${cls} transition hover:border-brand/40`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line bg-bg/50 px-3 py-5 text-center text-sm text-muted">{children}</p>;
}

export function Tabs({ items, current }: { items: { href: string; label: string; value: string }[]; current: string }) {
  return (
    <nav className="mb-5 flex w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface-2/70 p-1 text-sm sm:w-fit">
      {items.map((it) => (
        <Link
          key={it.value}
          href={it.href}
          aria-current={it.value === current ? "page" : undefined}
          className={[
            "flex min-h-9 items-center whitespace-nowrap rounded-xl px-3.5 transition",
            it.value === current ? "bg-surface font-semibold text-fg shadow-card" : "text-muted hover:text-fg",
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
    <details className="group rounded-2xl border border-line bg-surface shadow-card" open={open}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2 text-sm font-semibold text-brand marker:hidden">
        <span aria-hidden className="grid size-5 place-items-center rounded-md bg-brand-soft text-xs transition group-open:rotate-45">+</span>
        {summary}
      </summary>
      <div className="border-t border-line p-4">{children}</div>
    </details>
  );
}

/** Aviso destacado (dicas do assistente, alertas). */
export function Callout({
  tone = "brand",
  icon: Icon,
  title,
  children,
}: {
  tone?: Tone;
  icon?: LucideIcon;
  title?: ReactNode;
  children?: ReactNode;
}) {
  const tones: Record<Tone, string> = {
    muted: "bg-surface-2 text-fg",
    brand: "bg-brand-soft text-fg",
    danger: "bg-danger-soft text-fg",
    ok: "bg-ok-soft text-fg",
    warn: "bg-warn-soft text-fg",
  };
  const ink: Record<Tone, string> = { muted: "text-muted", brand: "text-brand", danger: "text-danger", ok: "text-ok", warn: "text-warn" };
  return (
    <div className={`flex gap-3 rounded-2xl px-4 py-3 text-sm ${tones[tone]}`}>
      {Icon && <Icon aria-hidden size={18} className={`mt-0.5 shrink-0 ${ink[tone]}`} />}
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-[13px] leading-relaxed text-fg/80">{children}</div>}
      </div>
    </div>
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

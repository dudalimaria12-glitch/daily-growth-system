import Link from "next/link";
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Plus, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { TabStrip } from "./tab-strip";

/* Peças visuais compartilhadas pelo app inteiro. Mudar aqui muda todas as telas. */

export const inputCls =
  "w-full min-w-0 min-h-11 rounded-xl border border-field bg-surface px-3 py-2 text-base text-fg outline-none transition-colors placeholder:text-muted hover:border-muted focus:border-brand focus:ring-2 focus:ring-brand/25 disabled:opacity-60 sm:text-sm";
export const labelCls = "grid min-w-0 grid-cols-1 content-start gap-1.5 text-note font-medium text-muted";
export const btnCls =
  "inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-55";
export const btnGhostCls =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-field bg-surface px-4 py-2 text-sm font-semibold text-fg transition-colors hover:border-muted hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-55";
/** Ação leve, para quando várias aparecem lado a lado. */
export const btnSoftCls =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-surface-2 px-3.5 py-2 text-sm font-semibold text-fg transition-colors hover:bg-brand-soft hover:text-brand disabled:cursor-not-allowed disabled:opacity-55";
/** Rosa de vela: só para capturar, gravar e o Top 3, sobre o verde-mar. */
export const btnKiteCls =
  "inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-kite-air px-4 py-2 text-sm font-bold text-on-kite-air transition-colors hover:bg-kite-air-strong disabled:cursor-not-allowed disabled:opacity-55";
/** Botão secundário sobre o verde-mar. */
export const btnSeaCls =
  "inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-sea-2 px-4 py-2 text-sm font-semibold text-on-sea transition-colors hover:bg-on-sea hover:text-sea disabled:cursor-not-allowed disabled:opacity-55";
export const iconBtnCls =
  "grid size-[40px] shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-55";
export const linkCls = "font-semibold text-brand underline-offset-4 hover:underline";
/** Apagar, em texto: fica dentro do detalhe do item, longe do toque acidental. */
export const textDangerCls =
  "inline-flex min-h-10 cursor-pointer items-center gap-1.5 text-sm font-semibold text-danger underline-offset-4 hover:underline disabled:opacity-55";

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
  /** Nota curta, mostrada abaixo do título. */
  eyebrow?: ReactNode;
}) {
  return (
    <section className={`min-w-0 rounded-3xl bg-surface p-4 sm:p-5 ${className}`}>
      {(title || action || eyebrow) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-x-3">
          <div className="min-w-0 grow basis-[min-content]">
            {title && <h2 className="text-lg leading-snug font-bold tracking-tight text-balance break-words">{title}</h2>}
            {eyebrow && <p className="mt-0.5 text-note text-muted">{eyebrow}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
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
      {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export type Tone = "muted" | "brand" | "danger" | "ok" | "warn" | "sun";

export function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: Tone }) {
  const tones: Record<Tone, string> = {
    muted: "bg-surface-2 text-muted",
    brand: "bg-brand-soft text-brand",
    danger: "bg-danger-soft text-danger",
    ok: "bg-ok-soft text-ok",
    warn: "bg-warn-soft text-warn",
    sun: "bg-sun text-on-sun",
  };
  return <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function Progress({ value, tone = "brand", label = true }: { value: number; tone?: "brand" | "ok" | "danger" | "warn"; label?: boolean }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const bar = { brand: "bg-brand", ok: "bg-ok", danger: "bg-danger", warn: "bg-warn" }[tone];
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="Progresso" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full rounded-full ${bar}`} style={{ width: `${v}%` }} />
      </div>
      {label && <span className="w-9 text-right text-xs font-medium tabular-nums text-muted">{v}%</span>}
    </div>
  );
}

/** Um número com seu nome. Vários juntos vão dentro de <Stats>. */
export function Stat({
  label,
  value,
  tone,
  hint,
  href,
}: {
  label: string;
  value: ReactNode;
  tone?: "ok" | "danger" | "warn" | "brand";
  hint?: ReactNode;
  /** Aceito por compatibilidade; o número fala sozinho. */
  icon?: LucideIcon;
  href?: string;
}) {
  const color = tone === "ok" ? "text-ok" : tone === "danger" ? "text-danger" : tone === "warn" ? "text-warn" : tone === "brand" ? "text-brand" : "";
  const body = (
    <>
      <p className="text-note text-muted">{label}</p>
      <p className={`mt-0.5 text-lg font-bold tracking-tight break-words sm:text-xl ${color}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </>
  );
  const cls = "block min-w-0 rounded-2xl bg-surface p-3.5 sm:p-4";
  return href ? (
    <Link href={href} className={`${cls} transition-colors hover:bg-brand-soft`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Faixa única de números, separados por linhas finas. Com letra muito grande no aparelho, vira uma coluna. */
export function Stats({ children, className = "", cols = "lg:grid-cols-4" }: { children: ReactNode; className?: string; cols?: string }) {
  return (
    <div className={`grid grid-cols-[repeat(auto-fit,minmax(max(8.75rem,50%-1px),1fr))] gap-px overflow-hidden rounded-3xl bg-line *:rounded-none max-lg:*:last:odd:col-span-full ${cols} ${className}`}>
      {children}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-bg/70 px-3 py-4 text-sm text-pretty text-muted">{children}</p>;
}

export function Tabs({ items, current, className = "mb-5" }: { items: { href: string; label: string; value: string }[]; current: string; className?: string }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <TabStrip aria-label="Filtros" current={current} className="w-full max-w-full gap-1 rounded-2xl bg-surface-2 p-1 text-sm sm:w-fit">
        {items.map((it) => (
          <Link
            key={it.value}
            href={it.href}
            aria-current={it.value === current ? "page" : undefined}
            className={[
              "flex min-h-10 items-center rounded-lg px-3.5 whitespace-nowrap transition-colors -outline-offset-2",
              it.value === current ? "bg-surface font-semibold text-brand" : "font-medium text-muted hover:text-fg",
            ].join(" ")}
          >
            {it.label}
          </Link>
        ))}
      </TabStrip>
    </div>
  );
}

/** Voltar / período atual / avançar (semana e mês). */
export function PeriodNav({ prev, current, next, unit, currentLabel = "Hoje" }: { prev: string; current: string; next: string; unit: [string, string]; currentLabel?: string }) {
  const cls = "grid min-h-11 min-w-11 place-items-center transition-colors hover:bg-brand-soft hover:text-brand -outline-offset-2";
  return (
    <nav aria-label="Período" className="flex overflow-hidden rounded-xl bg-surface text-sm font-semibold">
      <Link href={prev} className={cls} aria-label={unit[0]}>
        <ChevronLeft size={18} aria-hidden />
      </Link>
      <Link href={current} className={`${cls} border-x border-line px-4`}>
        {currentLabel}
      </Link>
      <Link href={next} className={cls} aria-label={unit[1]}>
        <ChevronRight size={18} aria-hidden />
      </Link>
    </nav>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="-mt-2 mb-1.5 -ml-1 inline-flex min-h-10 items-center gap-1.5 rounded-lg px-1 text-sm font-medium text-muted transition-colors hover:text-fg">
      <ArrowLeft size={16} aria-hidden /> {children}
    </Link>
  );
}

/** Bloco que abre e fecha sem JavaScript: "+" para criar algo, seta (reveal) para mostrar o que já existe. */
export function Disclosure({ summary, children, open = false, reveal = false }: { summary: ReactNode; children: ReactNode; open?: boolean; reveal?: boolean }) {
  return (
    <details className="group rounded-3xl bg-surface" open={open}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-3xl px-4 py-2 text-sm font-semibold text-brand transition-colors hover:bg-brand-soft sm:px-5">
        {reveal ? (
          <ChevronDown aria-hidden size={18} className="shrink-0 transition-transform group-open:rotate-180" />
        ) : (
          <Plus aria-hidden size={18} className="shrink-0 transition-transform group-open:rotate-45" />
        )}
        {summary}
      </summary>
      <div className="px-4 pt-2 pb-4 sm:px-5 sm:pb-5">{children}</div>
    </details>
  );
}

/** Campos opcionais de um formulário curto, atrás de um "+". Fechados, seguem com o valor padrão. */
export function Extras({ label, children, open = false }: { label: string; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group/extras">
      <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1.5 rounded-lg pr-2 text-sm font-semibold text-brand">
        <Plus size={16} aria-hidden className="transition-transform group-open/extras:rotate-45" />
        {label}
      </summary>
      <div className="pt-1">{children}</div>
    </details>
  );
}

/** Etapas em ordem (funil de conteúdo, parcerias): o nome à esquerda, os itens à direita. */
export function Stages({ children }: { children: ReactNode }) {
  return <ol className="@container -mb-2 divide-y divide-line">{children}</ol>;
}

export function Stage({ name, count, children }: { name: string; count: number; children: ReactNode }) {
  return (
    <li className="grid gap-x-4 py-2 first:pt-0 last:pb-0 @lg:grid-cols-[8.5rem_minmax(0,1fr)]">
      <h3 className="pt-2.5 text-sm leading-snug font-semibold text-muted @max-lg:pb-0.5">
        {name} <span className="font-normal whitespace-nowrap">({count})</span>
      </h3>
      <ul className="min-w-0 divide-y divide-line">{children}</ul>
    </li>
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
    sun: "bg-sun-soft text-fg",
  };
  const ink: Record<Tone, string> = {
    muted: "text-muted",
    brand: "text-brand",
    danger: "text-danger",
    ok: "text-ok",
    warn: "text-warn",
    sun: "text-fg",
  };
  return (
    <div className={`flex gap-3 rounded-2xl px-4 py-3 text-sm ${tones[tone]}`}>
      {Icon && <Icon aria-hidden size={18} className={`mt-0.5 shrink-0 ${ink[tone]}`} />}
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-sm leading-relaxed">{children}</div>}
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

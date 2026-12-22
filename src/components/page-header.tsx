import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  /** Aceito por compatibilidade: o menu já diz onde a pessoa está. */
  eyebrow?: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 md:mb-7">
      <div className="min-w-0">
        <h1 className="font-display text-[1.75rem] leading-[1.1] font-extrabold tracking-[-0.02em] text-balance break-words md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-[58ch] text-sm text-pretty text-muted md:text-base">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

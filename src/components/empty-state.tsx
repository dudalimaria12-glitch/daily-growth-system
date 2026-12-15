import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({
  icon: Icon,
  title,
  children,
  stage,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  stage?: string;
}) {
  return (
    <section className="flex flex-col items-center rounded-3xl border border-dashed border-line bg-surface/70 px-6 py-14 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
        <Icon aria-hidden size={22} />
      </span>
      <h2 className="font-medium">{title}</h2>
      {children && <div className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{children}</div>}
      {stage && (
        <span className="mt-4 rounded-full bg-surface-2 px-3 py-1 text-xs text-muted">{stage}</span>
      )}
    </section>
  );
}

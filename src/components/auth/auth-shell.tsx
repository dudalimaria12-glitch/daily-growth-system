import type { ReactNode } from "react";

export const authInput =
  "w-full min-h-11 rounded-xl border border-line bg-bg/60 px-3 py-2.5 text-sm outline-none placeholder:text-muted focus:border-brand";
export const authButton =
  "flex w-full items-center justify-center gap-3 rounded-xl bg-brand px-4 py-3 font-medium text-on-brand transition hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60";

export function AuthShell({ children, subtitle = "Sua central da vida" }: { children: ReactNode; subtitle?: string }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[radial-gradient(ellipse_at_top,var(--brand-soft),transparent_60%)] px-4 py-8">
      <div className="w-full max-w-sm rounded-[2rem] border border-line bg-surface p-8 shadow-card">
        <div className="mb-7 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" width={44} height={44} className="rounded-xl" />
          <div>
            <h1 className="font-display text-2xl font-medium tracking-tight">Duda OS</h1>
            <p className="text-sm text-muted">{subtitle}</p>
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}

export function AuthAlert({ children, tone = "danger" }: { children: ReactNode; tone?: "danger" | "ok" }) {
  return (
    <p
      role="alert"
      className={`mb-4 rounded-xl px-3 py-2 text-sm ${tone === "danger" ? "bg-danger-soft text-danger" : "bg-brand-soft text-brand"}`}
    >
      {children}
    </p>
  );
}

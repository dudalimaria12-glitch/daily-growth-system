import type { ReactNode } from "react";
import { Kite } from "../kite";
import { btnCls, inputCls } from "../ui";

export const authInput = inputCls;
export const authButton = `${btnCls} w-full gap-3`;

export function AuthShell({ children, subtitle = "Sua central da vida" }: { children: ReactNode; subtitle?: string }) {
  return (
    <main className="flex min-h-dvh flex-col bg-sea md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(24rem,1fr)]">
      <div className="on-sea relative flex flex-col justify-between overflow-hidden px-6 pt-[max(2.5rem,calc(env(safe-area-inset-top)+0.75rem))] pb-8 text-on-sea md:p-12">
        <Kite lines className="absolute right-6 bottom-3 w-[4.75rem] rotate-12 text-kite-air md:static md:order-2 md:mx-auto md:w-72" />
        <div className="md:order-1">
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.02em] md:text-5xl">Duda OS</h1>
          <p className="mt-1 text-on-sea-muted md:text-lg">{subtitle}</p>
        </div>
        <p className="hidden max-w-sm text-on-sea-muted md:order-3 md:block">Três prioridades por dia. O resto fica guardado para a hora certa.</p>
      </div>
      <div className="flex grow justify-center rounded-t-3xl bg-surface px-6 pt-8 pb-10 md:min-h-dvh md:items-center md:rounded-none">
        <div className="w-full max-w-sm">{children}</div>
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

import { formatMoney } from "@/lib/form";

/*
 * Gráficos leves em SVG/HTML, renderizados no servidor (sem biblioteca).
 * Receitas em azul do mar e despesas em coral: par validado para daltonismo.
 * Cada gráfico tem legenda, dica ao passar o mouse (<title>) e uma tabela
 * escondida para leitores de tela.
 */

const compact = (n: number) =>
  Math.abs(n) >= 1000 ? `${(n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : n.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

function niceMax(v: number) {
  if (v <= 0) return 100;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/** Barras agrupadas: receitas x despesas por mês (HTML/CSS, nítido em qualquer tela). */
export function MonthlyBars({
  data,
  highlight,
}: {
  data: { key: string; label: string; income: number; expense: number }[];
  highlight?: string;
}) {
  const max = niceMax(Math.max(...data.flatMap((d) => [d.income, d.expense]), 0));
  const ticks = [max, max / 2, 0];
  const h = (v: number) => `${Math.max(v > 0 ? 1.5 : 0, (v / max) * 100)}%`;

  return (
    <figure className="grid gap-3">
      <Legend
        items={[
          { label: "Receitas", color: "var(--income)" },
          { label: "Despesas", color: "var(--expense)" },
        ]}
      />
      <div className="grid grid-cols-[auto_1fr] gap-2" aria-hidden>
        <div className="flex h-48 flex-col justify-between text-right text-xs text-muted tabular-nums sm:h-56">
          {ticks.map((t) => (
            <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {compact(t)}
            </span>
          ))}
        </div>
        <div className="relative h-48 sm:h-56">
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
            <span className="border-t border-line" />
            <span className="border-t border-line" />
            <span className="border-t border-field" />
          </div>
          <div className="relative flex h-full items-stretch">
            {data.map((d) => {
              const on = d.key === highlight;
              return (
                <div key={d.key} className={`flex flex-1 items-end justify-center gap-0.5 px-1 ${on ? "bg-surface-2/70" : ""}`}>
                  <div
                    title={`${d.label}: receitas ${formatMoney(d.income)}`}
                    className="w-full max-w-5 rounded-t"
                    style={{ height: h(d.income), background: "var(--income)" }}
                  />
                  <div
                    title={`${d.label}: despesas ${formatMoney(d.expense)}`}
                    className="w-full max-w-5 rounded-t"
                    style={{ height: h(d.expense), background: "var(--expense)" }}
                  />
                </div>
              );
            })}
          </div>
        </div>
        <span />
        <div className="flex">
          {data.map((d) => (
            <span key={d.key} className={`flex-1 text-center text-xs ${d.key === highlight ? "font-bold text-fg" : "text-muted"}`}>
              {d.label}
            </span>
          ))}
        </div>
      </div>
      <div className="sr-only">
        <table>
          <caption>Receitas e despesas por mês</caption>
          <thead>
            <tr>
              <th>Mês</th>
              <th>Receitas</th>
              <th>Despesas</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key}>
                <td>{d.label}</td>
                <td>{formatMoney(d.income)}</td>
                <td>{formatMoney(d.expense)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

/** Ranking em barras horizontais (ex.: despesas por categoria), com limite opcional. */
export function RankBars({
  items,
  color = "var(--expense)",
  empty = "Sem dados.",
}: {
  items: { label: string; value: number; limit?: number; extra?: React.ReactNode }[];
  color?: string;
  empty?: string;
}) {
  if (items.length === 0) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  const max = Math.max(...items.map((i) => Math.max(i.value, i.limit ?? 0)), 1);
  const total = items.reduce((s, i) => s + i.value, 0);
  const w = (v: number) => `${Math.max(0, (v / max) * 100)}%`;
  return (
    <ul className="grid grid-cols-1 gap-3.5">
      {items.map((i) => {
        // O que passou do limite vira um pedaço separado, depois do traço.
        const over = i.limit !== undefined ? Math.max(0, i.value - i.limit) : 0;
        return (
          <li key={i.label} title={`${i.label}: ${formatMoney(i.value)}${i.limit ? ` de ${formatMoney(i.limit)}` : ""}`}>
            <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
              <span className="min-w-0">{i.label}</span>
              <span className="ml-auto flex flex-wrap items-center justify-end gap-x-1.5 text-xs text-muted tabular-nums">
                <span className={`text-sm font-semibold ${over ? "text-danger" : "text-fg"}`}>{formatMoney(i.value)}</span>
                {i.limit ? `de ${formatMoney(i.limit)}` : total > 0 ? `${Math.round((i.value / total) * 100)}%` : null}
                {i.extra}
              </span>
            </div>
            <div className="relative flex h-2.5 gap-0.5 rounded bg-surface-2">
              {i.value > 0 && <div className="h-full min-w-1 rounded" style={{ width: w(i.value - over), background: color }} />}
              {over > 0 && <div className="h-full min-w-1 rounded" style={{ width: w(over), background: "var(--danger)" }} />}
              {i.limit !== undefined && i.limit < max && (
                <span aria-hidden className="absolute -top-1 h-4.5 w-0.5 bg-fg" style={{ left: w(i.limit) }} />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Uma barra 100% dividida em partes (ex.: para onde vai a receita). */
export function SplitBar({ parts, total }: { parts: { label: string; value: number; color: string }[]; total?: number }) {
  const sum = total ?? parts.reduce((s, p) => s + Math.max(0, p.value), 0);
  if (sum <= 0) return null;
  return (
    <div className="grid gap-3">
      <div className="flex h-5 gap-0.5 overflow-hidden rounded-md" role="img" aria-label={parts.map((p) => `${p.label} ${formatMoney(p.value)}`).join(", ")}>
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <div key={p.label} title={`${p.label}: ${formatMoney(p.value)}`} style={{ width: `${(p.value / sum) * 100}%`, background: p.color }} />
          ))}
      </div>
      <ul className="grid gap-1.5 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex flex-wrap items-center justify-between gap-x-2">
            <span className="flex items-center gap-2 text-muted">
              <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: p.color }} />
              {p.label}
            </span>
            <span className="ml-auto font-semibold tabular-nums">
              {formatMoney(p.value)} <span className="text-xs font-normal text-muted">{Math.round((p.value / sum) * 100)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Saldo acumulado ao longo do mês (linha com área). */
export function BalanceLine({ points, label }: { points: { day: number; value: number }[]; label: string }) {
  if (points.length < 2) return null;
  const W = 640;
  const H = 120;
  const pad = 6;
  const vals = points.map((p) => p.value);
  const min = Math.min(0, ...vals);
  const max = Math.max(0, ...vals) || 1;
  const days = points[points.length - 1].day;
  const x = (d: number) => pad + ((d - 1) / Math.max(1, days - 1)) * (W - pad * 2);
  const y = (v: number) => pad + (1 - (v - min) / (max - min || 1)) * (H - pad * 2);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label}>
      <line x1={pad} x2={W - pad} y1={y(0)} y2={y(0)} stroke="var(--line)" />
      <path d={`${line} L${x(last.day)},${y(0)} L${x(points[0].day)},${y(0)} Z`} fill="var(--income)" opacity="0.14" />
      <path d={line} fill="none" stroke="var(--income)" strokeWidth="2" strokeLinejoin="round" />
      <circle cx={x(last.day)} cy={y(last.value)} r="4.5" fill="var(--income)" stroke="var(--surface)" strokeWidth="2">
        <title>{`Dia ${last.day}: ${formatMoney(last.value)}`}</title>
      </circle>
    </svg>
  );
}

/** Anel de progresso (ex.: reserva de emergência). */
export function Ring({ value, size = 96, children }: { value: number; size?: number; children?: React.ReactNode }) {
  const v = Math.max(0, Math.min(1, value));
  const r = size / 2 - 7;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth="8" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={v >= 1 ? "var(--ok)" : "var(--brand)"}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${c * v} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

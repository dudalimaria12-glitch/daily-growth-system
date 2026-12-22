import type { Metadata } from "next";
import { ArrowLeftRight, CalendarClock, ExternalLink, Gift, PiggyBank, Tag, Trash2 } from "lucide-react";
import { FinanceHeader } from "@/components/finance-header";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, btnSoftCls, Callout, Card, Disclosure, Empty, Extras, Field, iconBtnCls, inputCls, Progress, Stat, Stats, textDangerCls, type Tone } from "@/components/ui";
import { addWishSavings, createWish, deleteWish, moveWish, purchaseWish, unpurchaseWish, updateWish } from "@/lib/actions/wishlist";
import { shortDate } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { financeParams } from "@/lib/finance/view";
import { formatMoney } from "@/lib/form";

export const metadata: Metadata = { title: "Wishlist · Finanças" };

type Horizon = "curto" | "longo";
type Wish = {
  id: string;
  horizon: Horizon;
  title: string;
  price: number | null;
  saved: number;
  priority: number;
  url: string | null;
  notes: string | null;
  target_date: string | null;
  purchased_at: string | null;
};

const HORIZON: Record<Horizon, { label: string; hint: string }> = {
  curto: { label: "Curto prazo", hint: "Até 12 meses" },
  longo: { label: "Longo prazo", hint: "Mais de 1 ano" },
};
const PRIORITY: Record<number, { label: string; tone: Tone }> = {
  1: { label: "prioridade alta", tone: "brand" },
  2: { label: "Média", tone: "muted" },
  3: { label: "quando der", tone: "muted" },
};

const MONTH_YEAR = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "short", year: "numeric" });
const monthYear = (iso: string) => MONTH_YEAR.format(new Date(`${iso}T12:00:00Z`)).replace(".", "").replace(" de ", "/");

/** Meses inteiros (mínimo 1) entre hoje e a data-alvo. */
function monthsUntil(today: string, target: string) {
  const [y1, m1, d1] = today.split("-").map(Number);
  const [y2, m2, d2] = target.split("-").map(Number);
  const months = (y2 - y1) * 12 + (m2 - m1) + (d2 >= d1 ? 0 : -1);
  return Math.max(1, months);
}

function plan(w: Wish, today: string) {
  const left = w.price ? Math.max(0, w.price - w.saved) : null;
  const pct = w.price ? (w.saved / w.price) * 100 : 0;
  const late = !!w.target_date && w.target_date < today;
  const perMonth = left && w.target_date && !late ? left / monthsUntil(today, w.target_date) : null;
  return { left, pct, perMonth, late };
}

export default async function WishlistPage({ searchParams }: PageProps<"/financas/wishlist">) {
  const { ledger, ym, today, info } = financeParams(await searchParams);
  const { supabase } = await getDb();
  const { data } = await supabase
    .from("wishlist_items")
    .select("id, horizon, title, price, saved, priority, url, notes, target_date, purchased_at")
    .eq("ledger", ledger)
    .is("deleted_at", null)
    .order("priority")
    .order("target_date", { nullsFirst: false })
    .order("created_at");
  const all = ((data ?? []) as Wish[]).map((w) => ({ ...w, price: w.price === null ? null : Number(w.price), saved: Number(w.saved) }));
  const open = all.filter((w) => !w.purchased_at);
  const bought = all.filter((w) => w.purchased_at).sort((a, b) => (b.purchased_at ?? "").localeCompare(a.purchased_at ?? ""));
  const back = `/financas/wishlist?${new URLSearchParams({ livro: ledger }).toString()}`;

  const totals = (h: Horizon) => {
    const items = open.filter((w) => w.horizon === h);
    return {
      items,
      price: items.reduce((a, w) => a + (w.price ?? 0), 0),
      left: items.reduce((a, w) => a + (plan(w, today).left ?? 0), 0),
    };
  };
  const curto = totals("curto");
  const longo = totals("longo");
  const savedAll = open.reduce((a, w) => a + w.saved, 0);
  const year = today.slice(0, 4);
  const boughtYear = bought.filter((w) => w.purchased_at?.startsWith(year));
  const monthlyPlan = open.reduce((a, w) => a + (plan(w, today).perMonth ?? 0), 0);
  const noPrice = open.filter((w) => !w.price).length;

  return (
    <>
      <FinanceHeader
        section="/financas/wishlist"
        title="Wishlist"
        ledger={ledger}
        ym={ym}
        label={info.label}
        prev={info.prev}
        next={info.next}
        showMonth={false}
      />

      <Stats className="mb-5">
        <Stat label="Curto prazo" value={formatMoney(curto.left)} hint={`falta juntar em ${curto.items.length} ${curto.items.length === 1 ? "item" : "itens"}`} />
        <Stat label="Longo prazo" value={formatMoney(longo.left)} hint={`falta juntar em ${longo.items.length} ${longo.items.length === 1 ? "item" : "itens"}`} />
        <Stat label="Já guardado" value={formatMoney(savedAll)} tone={savedAll > 0 ? "ok" : undefined} hint="somando todos os desejos" />
        <Stat label={`Realizados em ${year}`} value={boughtYear.length} hint={boughtYear.length ? formatMoney(boughtYear.reduce((a, w) => a + (w.price ?? 0), 0)) : "nenhum ainda"} />
      </Stats>

      {(monthlyPlan > 0 || noPrice > 0) && (
        <div className="mb-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {monthlyPlan > 0 && (
            <Callout icon={CalendarClock} title={`Guarde ${formatMoney(monthlyPlan)} por mês para cumprir as datas`}>
              É a soma do que falta em cada desejo com data-alvo, dividido pelos meses até lá. Se apertar, mova algum para o longo prazo ou estique a data.
            </Callout>
          )}
          {noPrice > 0 && (
            <Callout tone="muted" icon={Tag} title={`${noPrice} ${noPrice === 1 ? "desejo está" : "desejos estão"} sem preço`}>
              Coloque um valor aproximado para ver quanto falta e quanto guardar por mês.
            </Callout>
          )}
        </div>
      )}

      <div className="mb-5">
        <Disclosure summary="Novo desejo" open={open.length === 0}>
          <WishForm action={createWish} ledger={ledger} back={back} submit="Adicionar à wishlist" />
        </Disclosure>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start xl:gap-5">
        {(["curto", "longo"] as const).map((h) => {
          const t = h === "curto" ? curto : longo;
          return (
            <Card
              key={h}
              eyebrow={HORIZON[h].hint}
              title={HORIZON[h].label}
              action={t.price > 0 ? <span className="text-sm font-semibold tabular-nums text-muted">{formatMoney(t.price)} no total</span> : undefined}
            >
              {t.items.length === 0 ? (
                <Empty>{h === "curto" ? "Nada para os próximos meses ainda." : "Sonhos maiores entram aqui: viagem, carro, apartamento…"}</Empty>
              ) : (
                <ul className="-mb-2 divide-y divide-line">
                  {t.items.map((w) => (
                    <WishItem key={w.id} w={w} today={today} back={back} />
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>

      {bought.length > 0 && (
        <div className="mt-5">
          <Disclosure reveal summary={`Realizados (${bought.length})`}>
            <ul className="divide-y divide-line">
              {bought.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-ok-soft text-ok">
                    <Gift size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-item break-words">{w.title}</p>
                    <p className="text-note text-muted">
                      {HORIZON[w.horizon].label} · comprado em {shortDate(w.purchased_at!)}
                    </p>
                  </div>
                  {w.price && <span className="ml-auto font-semibold tabular-nums">{formatMoney(w.price)}</span>}
                  <form action={unpurchaseWish}>
                    <input type="hidden" name="id" value={w.id} />
                    <input type="hidden" name="back" value={back} />
                    <SubmitButton pendingText="" className="inline-flex min-h-10 cursor-pointer items-center rounded-lg px-2 text-sm font-semibold text-brand hover:bg-brand-soft">
                      Desfazer
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-note text-muted">Desfazer só volta o item para a lista. Se você lançou a despesa, apague-a em Lançamentos.</p>
          </Disclosure>
        </div>
      )}
    </>
  );
}

function WishItem({ w, today, back }: { w: Wish; today: string; back: string }) {
  const { left, pct, perMonth, late } = plan(w, today);
  const done = w.price !== null && left === 0;
  const other: Horizon = w.horizon === "curto" ? "longo" : "curto";
  const hidden = (
    <>
      <input type="hidden" name="id" value={w.id} />
      <input type="hidden" name="back" value={back} />
    </>
  );

  return (
    <li className="py-3.5 first:pt-0">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <div className="min-w-0 grow basis-48">
          <p className="text-item font-semibold break-words">
            {w.title}
            {w.url && (
              <a href={w.url} target="_blank" rel="noopener noreferrer" className="ml-1.5 inline-flex align-[-2px] text-brand" title="Abrir link">
                <ExternalLink size={15} aria-label="Abrir link" />
              </a>
            )}
          </p>
          {(w.priority !== 2 || w.target_date || done) && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {w.priority !== 2 && <Badge tone={PRIORITY[w.priority].tone}>{PRIORITY[w.priority].label}</Badge>}
              {w.target_date && (
                <Badge tone={late ? "warn" : "muted"}>
                  {late ? "atrasado · era até " : "até "}
                  {monthYear(w.target_date)}
                </Badge>
              )}
              {done && <Badge tone="ok">dinheiro pronto</Badge>}
            </div>
          )}
        </div>
        <p className="ml-auto text-right tabular-nums">
          <span className="block font-semibold">{w.price ? formatMoney(w.price) : "sem preço"}</span>
          {w.saved > 0 && <span className="block text-note text-muted">{formatMoney(w.saved)} guardado</span>}
        </p>
      </div>

      {w.price !== null && (
        <div className="mt-2.5">
          <Progress value={pct} tone={done ? "ok" : "brand"} />
          <p className="mt-1 text-note text-muted">
            {done ? "Já dá para comprar." : `Faltam ${formatMoney(left ?? 0)}`}
            {perMonth ? ` · guarde ${formatMoney(perMonth)} por mês` : ""}
          </p>
        </div>
      )}
      {w.notes && <p className="mt-1.5 text-note text-muted">{w.notes}</p>}

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <form action={addWishSavings} className="flex min-w-0 items-center gap-1.5">
          {hidden}
          <input name="amount" required inputMode="decimal" placeholder="R$" aria-label={`Valor guardado para ${w.title}`} className={`${inputCls} w-28!`} />
          <SubmitButton pendingText="…" className={btnSoftCls} name="op" value="guardar">
            <PiggyBank size={16} aria-hidden /> Guardar
          </SubmitButton>
        </form>
        <form action={moveWish} className="ml-auto">
          {hidden}
          <input type="hidden" name="horizon" value={other} />
          <SubmitButton pendingText="" title={`Mover para ${HORIZON[other].label.toLowerCase()}`} className={iconBtnCls}>
            <ArrowLeftRight size={16} aria-hidden />
          </SubmitButton>
        </form>
      </div>

      <div className="mt-1 flex flex-wrap items-start gap-x-4">
        <details className="group open:w-full">
          <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-brand marker:hidden">
            <Gift size={16} aria-hidden /> Comprei
          </summary>
          <form action={purchaseWish} className="mt-1 mb-2 grid grid-cols-1 gap-3 rounded-xl bg-bg p-3 sm:grid-cols-2 sm:p-4">
            {hidden}
            <Field label="Quanto custou">
              <input name="amount" inputMode="decimal" defaultValue={w.price ? String(w.price).replace(".", ",") : ""} placeholder="0,00" className={inputCls} />
            </Field>
            <Field label="Quando">
              <input type="date" name="purchased_at" defaultValue={today} className={inputCls} />
            </Field>
            <label className="flex min-h-10 items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" name="launch" defaultChecked className="size-5 accent-[var(--brand)]" /> Lançar como despesa paga em Lançamentos
            </label>
            <div className="sm:col-span-2">
              <SubmitButton className={btnCls}>Marcar como realizado</SubmitButton>
            </div>
          </form>
        </details>
        <details className="group open:w-full">
          <summary className="inline-flex min-h-10 cursor-pointer list-none items-center text-sm font-semibold text-muted hover:text-fg marker:hidden">Editar</summary>
          <div className="mt-1 mb-2 grid gap-4 rounded-xl bg-bg p-3 sm:p-4">
            <WishForm action={updateWish} back={back} w={w} submit="Salvar" />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
              <form action={addWishSavings} className="flex items-center gap-2">
                {hidden}
                <input type="hidden" name="op" value="retirar" />
                <input name="amount" required inputMode="decimal" placeholder="R$" aria-label="Valor a retirar" className={`${inputCls} w-28!`} />
                <SubmitButton className={btnSoftCls}>Retirar do guardado</SubmitButton>
              </form>
              <form action={deleteWish}>
                {hidden}
                <SubmitButton pendingText="Apagando…" className={textDangerCls}>
                  <Trash2 size={16} aria-hidden /> Apagar desejo
                </SubmitButton>
              </form>
            </div>
          </div>
        </details>
      </div>
    </li>
  );
}

function WishForm({
  action,
  back,
  submit,
  ledger,
  w,
}: {
  action: (fd: FormData) => Promise<void>;
  back: string;
  submit: string;
  ledger?: string;
  w?: Wish;
}) {
  const brl = (n: number | null | undefined) => (n ? String(n).replace(".", ",") : "");
  return (
    <form action={action} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {w && <input type="hidden" name="id" value={w.id} />}
      {ledger && <input type="hidden" name="ledger" value={ledger} />}
      <input type="hidden" name="back" value={back} />
      <fieldset className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-4">
        <legend className="sr-only">Prazo</legend>
        {(["curto", "longo"] as const).map((h) => (
          <label
            key={h}
            className="flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-xl border border-field bg-surface px-2 py-1.5 text-sm font-semibold transition-colors has-checked:border-brand has-checked:bg-brand-soft has-checked:text-brand has-focus-visible:ring-2 has-focus-visible:ring-brand/25"
          >
            <input type="radio" name="horizon" value={h} defaultChecked={(w?.horizon ?? "curto") === h} className="sr-only" />
            {HORIZON[h].label}
            <span className="text-xs font-normal text-muted">{HORIZON[h].hint}</span>
          </label>
        ))}
      </fieldset>
      <Field label="O que você quer" className="sm:col-span-2">
        <input name="title" required maxLength={200} defaultValue={w?.title} placeholder="Ex.: estetoscópio Littmann, viagem para Portugal…" className={inputCls} />
      </Field>
      <Field label="Preço (R$)">
        <input name="price" inputMode="decimal" defaultValue={brl(w?.price)} placeholder="0,00" className={inputCls} />
      </Field>
      <Field label="Já guardado (R$)">
        <input name="saved" inputMode="decimal" defaultValue={brl(w?.saved)} placeholder="0,00" className={inputCls} />
      </Field>
      <Field label="Prioridade">
        <select name="priority" defaultValue={String(w?.priority ?? 2)} className={inputCls}>
          <option value="1">Alta</option>
          <option value="2">Média</option>
          <option value="3">Quando der</option>
        </select>
      </Field>
      <Field label="Quero até" hint="Opcional: calcula quanto guardar por mês">
        <input type="date" name="target_date" defaultValue={w?.target_date ?? ""} className={inputCls} />
      </Field>
      <div className="sm:col-span-2 lg:col-span-4">
        <Extras label="Link e notas" open={!!(w?.url || w?.notes)}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Link">
              <input name="url" type="text" inputMode="url" defaultValue={w?.url ?? ""} placeholder="loja, produto, inspiração…" className={inputCls} />
            </Field>
            <Field label="Notas">
              <input name="notes" maxLength={2000} defaultValue={w?.notes ?? ""} placeholder="Cor, tamanho, por que você quer…" className={inputCls} />
            </Field>
          </div>
        </Extras>
      </div>
      <div className="sm:col-span-2 lg:col-span-4">
        <SubmitButton className={`${btnCls} w-full sm:w-auto`}>{submit}</SubmitButton>
      </div>
    </form>
  );
}


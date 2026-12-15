import type { Metadata } from "next";
import { BadgeCheck, CalendarDays, Calculator, Info, Landmark, Scale, Stethoscope } from "lucide-react";
import { FinanceHeader } from "@/components/finance-header";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, btnGhostCls, Callout, Card, Field, inputCls, Stat } from "@/components/ui";
import { saveFinanceProfile } from "@/lib/actions/finance";
import { getFinanceProfile } from "@/lib/finance/profile";
import { breakEvenPj, compareRegimes, OBLIGATIONS, PARAMS, pct, REGIMES, TAX_YEAR } from "@/lib/finance/tax";
import { financeParams, monthlySeries, workIncome } from "@/lib/finance/view";
import { formatMoney } from "@/lib/form";

export const metadata: Metadata = { title: "Impostos · Finanças" };

const CHECKLIST: { title: string; text: string }[] = [
  { title: "CRM ativo e anuidade em dia", text: "A anuidade entra como despesa no livro-caixa se você atende como autônoma." },
  { title: "Inscrição no INSS como contribuinte individual", text: "Quando um hospital ou clínica paga você no CPF, ele retém 11% de INSS; o resto até o teto você completa na GPS." },
  { title: "Carnê-Leão Web no e-CAC", text: "Obrigatório para o que você recebe de pacientes (pessoas físicas) ou do exterior. Recebimentos de empresas já vêm com IR retido." },
  { title: "Livro-caixa organizado", text: "Guarde notas de despesas do consultório: aluguel de sala, materiais, CRM, cursos e congressos. Elas reduzem o IR na pessoa física." },
  { title: "Conta separada para impostos", text: "A cada plantão recebido, transfira na hora o percentual indicado acima. Imposto não é dinheiro seu." },
  { title: "Decidir sobre a PJ com a contadora", text: "Use o simulador acima. Abrir PJ costuma compensar quando a renda de trabalho fica estável acima do ponto de virada." },
  { title: "Seguro de responsabilidade civil e de renda", text: "No começo da carreira, um mês sem plantões sem seguro de renda pesa mais que o imposto." },
  { title: "Declaração anual do IR (março a maio)", text: "Junte informes de rendimentos de cada fonte pagadora, carnê-leão e livro-caixa já em janeiro." },
];

export default async function ImpostosPage({ searchParams }: PageProps<"/financas/impostos">) {
  const sp = await searchParams;
  const { ledger, ym, info } = financeParams(sp);
  const profile = await getFinanceProfile();
  const { months, byMonth } = await monthlySeries(ym, 3, ["pessoal"]);
  const workByMonth = months.map((m) => workIncome(byMonth.get(m) ?? [], profile));
  const withIncome = workByMonth.filter((v) => v > 0);
  const avgWork = withIncome.length ? withIncome.reduce((a, b) => a + b, 0) / withIncome.length : 0;

  const simRaw = typeof sp.bruto === "string" ? Number(sp.bruto.replace(/\./g, "").replace(",", ".")) : NaN;
  const bruto = Number.isFinite(simRaw) && simRaw > 0 ? Math.min(simRaw, 400000) : Math.round(avgWork) || 10000;
  const results = compareRegimes({ bruto, ...profile });
  const applicable = results.filter((r) => r.aplicavel);
  const cheapest = applicable.reduce((a, b) => (b.total < a.total ? b : a));
  const mine = results.find((r) => r.id === profile.regime) ?? results[0];
  const maxTotal = Math.max(...results.map((r) => r.total), 1);
  const breakEven = breakEvenPj(profile);
  const back = `/financas/impostos?${new URLSearchParams({ livro: ledger, mes: ym }).toString()}`;

  return (
    <>
      <FinanceHeader section="/financas/impostos" ledger={ledger} ym={ym} label={info.label} prev={info.prev} next={info.next} showLedgers={false} showMonth={false} title="Impostos e assistente" />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Renda de trabalho" value={formatMoney(avgWork)} icon={Stethoscope} hint={withIncome.length ? `média de ${withIncome.length} ${withIncome.length === 1 ? "mês" : "meses"}` : "sem lançamentos ainda"} />
        <Stat label="Seu regime" value={<span className="text-base sm:text-lg">{REGIMES[profile.regime]}</span>} icon={Landmark} />
        <Stat label="Separe de cada recebimento" value={pct(mine.aliquotaEfetiva)} tone="brand" icon={Calculator} hint={`para ${formatMoney(bruto)}/mês`} />
        <Stat
          label="Ponto de virada PJ"
          value={breakEven ? formatMoney(breakEven) : "—"}
          icon={Scale}
          hint="renda/mês em que a PJ compensa"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
        <div className="grid gap-5">
          <Card eyebrow="Simulador" title="Quanto você pagaria em cada regime">
            <form method="get" className="mb-5 flex flex-wrap items-end gap-2">
              <input type="hidden" name="livro" value={ledger} />
              <input type="hidden" name="mes" value={ym} />
              <Field label="Receita bruta de trabalho por mês (R$)" className="min-w-48 flex-1">
                <input name="bruto" inputMode="decimal" defaultValue={String(bruto).replace(".", ",")} className={`${inputCls} text-base font-semibold`} />
              </Field>
              <button type="submit" className={btnCls}>
                Simular
              </button>
            </form>

            <ul className="grid gap-4">
              {results.map((r) => {
                const best = r.id === cheapest.id;
                return (
                  <li key={r.id} className={`rounded-2xl border p-4 ${best ? "border-ok/50 bg-ok-soft/40" : "border-line"}`}>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">
                        {r.nome} {best && <Badge tone="ok">mais barato</Badge>} {r.id === profile.regime && <Badge tone="brand">seu regime</Badge>}
                      </p>
                      <p className="text-sm tabular-nums">
                        <span className="text-lg font-semibold">{formatMoney(r.total)}</span>
                        <span className="text-muted"> /mês · {pct(r.aliquotaEfetiva)}</span>
                      </p>
                    </div>
                    <div className="mb-3 h-2.5 rounded-full bg-surface-2" role="img" aria-label={`${pct(r.aliquotaEfetiva)} de impostos`}>
                      <div className="h-full rounded-full" style={{ width: `${(r.total / maxTotal) * 100}%`, background: best ? "var(--ok)" : "var(--brand)" }} />
                    </div>
                    <p className="mb-2 text-[13px] text-muted">{r.resumo}</p>
                    <dl className="grid gap-x-6 gap-y-1 text-[13px] sm:grid-cols-2">
                      {r.itens.map((i) => (
                        <div key={i.label} className="flex justify-between gap-2">
                          <dt className="text-muted">{i.label}</dt>
                          <dd className="tabular-nums">{formatMoney(i.value)}</dd>
                        </div>
                      ))}
                      <div className="flex justify-between gap-2 font-semibold sm:col-span-2">
                        <dt>Fica com você</dt>
                        <dd className="tabular-nums">{formatMoney(r.liquido)}</dd>
                      </div>
                    </dl>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-muted">
              Estimativa mensal com as tabelas de {TAX_YEAR}: IR com a isenção até {formatMoney(PARAMS.reducao.isencaoAte)} da Lei 15.270/2025, INSS com teto de{" "}
              {formatMoney(PARAMS.tetoInss)} e Simples pelo faturamento dos últimos 12 meses ({formatMoney(bruto * 12)}). Não inclui a tributação de lucros acima de R$ 50 mil por
              mês nem a transição da reforma tributária (CBS/IBS a partir de 2027). Confirme a decisão com a sua contadora.
            </p>
          </Card>

          <Card eyebrow="Início de carreira" title="Checklist da médica recém-formada">
            <ol className="grid gap-3">
              {CHECKLIST.map((c, i) => (
                <li key={c.title} className="flex gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand">{i + 1}</span>
                  <div>
                    <p className="text-sm font-semibold">{c.title}</p>
                    <p className="text-[13px] leading-relaxed text-muted">{c.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="grid gap-5">
          <Card eyebrow="Agenda" title={`Obrigações · ${REGIMES[profile.regime]}`}>
            <ul className="grid gap-3">
              {OBLIGATIONS.filter((o) => o.para.includes(profile.regime)).map((o) => (
                <li key={o.oque} className="flex gap-3">
                  <CalendarDays size={18} aria-hidden className="mt-0.5 shrink-0 text-brand" />
                  <div>
                    <p className="text-sm font-semibold">{o.quando}</p>
                    <p className="text-[13px] text-muted">{o.oque}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card eyebrow="Seu perfil" title="Dados que o assistente usa">
            <form id="perfil" action={saveFinanceProfile} className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <input type="hidden" name="back" value={back} />
              <Field label="Regime atual" className="sm:col-span-2 lg:col-span-1 xl:col-span-2">
                <select name="regime" defaultValue={profile.regime} className={inputCls}>
                  {Object.entries(REGIMES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Dependentes no IR">
                <input name="dependentes" type="number" min={0} max={10} defaultValue={profile.dependentes} className={inputCls} />
              </Field>
              <Field label="Livro-caixa (R$/mês)" hint="despesas do consultório">
                <input name="livroCaixa" inputMode="decimal" defaultValue={fmtNum(profile.livroCaixa)} className={inputCls} />
              </Field>
              <Field label="ISS da PJ (%)" hint="2% a 5%, conforme o município">
                <input name="iss" inputMode="decimal" defaultValue={fmtNum(profile.iss * 100)} className={inputCls} />
              </Field>
              <Field label="ISS fixo autônoma (R$/mês)">
                <input name="issFixoPf" inputMode="decimal" defaultValue={fmtNum(profile.issFixoPf)} className={inputCls} />
              </Field>
              <Field label="Contabilidade PJ (R$/mês)">
                <input name="contador" inputMode="decimal" defaultValue={fmtNum(profile.contador)} className={inputCls} />
              </Field>
              <Field label="Reserva guardada (R$)">
                <input name="reservaAtual" inputMode="decimal" defaultValue={fmtNum(profile.reservaAtual)} className={inputCls} />
              </Field>
              <Field label="Meta da reserva (meses)">
                <input name="reservaMeses" type="number" min={1} max={24} defaultValue={profile.reservaMeses} className={inputCls} />
              </Field>
              <Field label="Categorias de receita do trabalho" hint="separadas por vírgula" className="sm:col-span-2 lg:col-span-1 xl:col-span-2">
                <input name="categoriasTrabalho" defaultValue={profile.categoriasTrabalho.join(", ")} className={inputCls} />
              </Field>
              <div className="sm:col-span-2 lg:col-span-1 xl:col-span-2">
                <SubmitButton className={`${btnGhostCls} w-full`}>Salvar perfil</SubmitButton>
              </div>
            </form>
          </Card>

          <Callout tone="muted" icon={Info} title="Por que isso importa">
            Na pessoa física, IR e INSS podem levar perto de 30% de cada plantão. Saber o número exato e separar na hora evita a surpresa da declaração.
          </Callout>
          <Callout tone="ok" icon={BadgeCheck} title="Dica">
            Receba plantões numa conta e pague a vida em outra. Fica fácil ver o que é renda, o que é imposto e o que é gasto.
          </Callout>
        </div>
      </div>
    </>
  );
}

function fmtNum(n: number) {
  return n ? String(Math.round(n * 100) / 100).replace(".", ",") : "";
}

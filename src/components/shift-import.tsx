"use client";

import { useRef, useState, useTransition } from "react";
import { AlertTriangle, Check, FileUp } from "lucide-react";
import { Badge, btnCls, btnGhostCls, Callout, Empty, Extras, Field, inputCls, type Tone } from "@/components/ui";
import { importShifts, previewShifts } from "@/lib/actions/shifts";
import { shortDate } from "@/lib/dates";
import {
  parseCsv,
  readTable,
  SHIFT_FIELDS,
  toEntries,
  type PlannedShift,
  type ShiftColumns,
  type ShiftField,
  type ShiftTable,
} from "@/lib/finance/shifts";
import { readXlsx } from "@/lib/finance/xlsx";
import { formatMoney } from "@/lib/form";

const ACTION: Record<PlannedShift["action"], { label: string; tone: Tone }> = {
  novo: { label: "novo", tone: "brand" },
  atualiza: { label: "atualiza", tone: "warn" },
  igual: { label: "já lançado", tone: "muted" },
};

const REQUIRED: ShiftField[] = ["date", "amount"];

async function readFile(file: File): Promise<ShiftTable | null> {
  const buffer = await file.arrayBuffer();
  const head = new Uint8Array(buffer.slice(0, 4));
  if (head[0] === 0x50 && head[1] === 0x4b) {
    const tables = (await readXlsx(buffer)).map(readTable).filter((t) => t !== null);
    const known = (t: ShiftTable) => Object.values(t.columns).filter((c) => c !== null).length;
    return tables.sort((a, b) => known(b) - known(a))[0] ?? null;
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    text = new TextDecoder("windows-1252").decode(buffer);
  }
  if (text.startsWith("%PDF") || text.includes("\u0000")) return null;
  return readTable(parseCsv(text));
}

/** Lê o arquivo exportado pelo Meu Plantão, mostra o que vai entrar e só lança depois do toque em "Lançar". */
export function ShiftImport() {
  const input = useRef<HTMLInputElement>(null);
  const [table, setTable] = useState<ShiftTable | null>(null);
  const [columns, setColumns] = useState<ShiftColumns | null>(null);
  const [fallback, setFallback] = useState<"pago" | "pendente">("pendente");
  const [plan, setPlan] = useState<PlannedShift[]>([]);
  const [off, setOff] = useState<Set<number>>(new Set());
  const [skipped, setSkipped] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function check(t: ShiftTable, c: ShiftColumns, f: "pago" | "pendente") {
    setPlan([]);
    setOff(new Set());
    setSkipped(0);
    setError(null);
    if (REQUIRED.some((k) => c[k] === null)) return;
    const read = toEntries(t.rows, c, f);
    setSkipped(read.skipped);
    if (read.entries.length === 0) return;
    start(async () => {
      const res = await previewShifts(read.entries).catch(() => ({ plan: undefined, error: "Sem conexão. Tente de novo." }));
      if (res.error) setError(res.error);
      setPlan(res.plan ?? []);
    });
  }

  function reset() {
    setTable(null);
    setColumns(null);
    setPlan([]);
    setError(null);
  }

  async function choose(file: File | undefined) {
    if (!file) return;
    setDone(null);
    reset();
    if (file.size > 5_000_000) return setError("Esse arquivo é grande demais. Exporte um período menor.");
    const t = await readFile(file).catch(() => null);
    if (!t) return setError("Não consegui ler esse arquivo. No Meu Plantão, exporte o resumo em CSV ou Excel (.xlsx), não em PDF.");
    setTable(t);
    setColumns(t.columns);
    check(t, t.columns, fallback);
  }

  const chosen = plan.filter((p, i) => p.action !== "igual" && !off.has(i));
  const total = chosen.reduce((s, p) => s + p.amount, 0);
  const missing = columns ? REQUIRED.filter((k) => columns[k] === null) : [];

  function launch() {
    start(async () => {
      const res = await importShifts(chosen.map(({ description, amount, occurred_on, status, payDateKnown }) => ({ description, amount, occurred_on, status, payDateKnown }))).catch(() => ({
        error: "Sem conexão. Escolha o arquivo de novo: o que já entrou não se repete.",
        created: 0,
        updated: 0,
      }));
      if (res.error) return setError(res.error);
      const parts = [
        res.created ? `${res.created} ${res.created === 1 ? "plantão lançado" : "plantões lançados"}` : null,
        res.updated ? `${res.updated} ${res.updated === 1 ? "atualizado" : "atualizados"}` : null,
      ].filter(Boolean);
      reset();
      setDone(parts.length ? `${parts.join(" e ")}.` : "Tudo já estava lançado.");
    });
  }

  return (
    <div className="grid gap-4">
      <input
        ref={input}
        type="file"
        accept=".csv,.txt,.xlsx,text/csv,text/comma-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="sr-only"
        tabIndex={-1}
        aria-label="Arquivo do Meu Plantão"
        onChange={(e) => {
          void choose(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {!table && (
        <>
          <ol className="grid list-decimal gap-1 pl-5 text-sm text-pretty text-muted">
            <li>No Meu Plantão, exporte o resumo do mês em CSV ou Excel e salve no aparelho.</li>
            <li>Escolha o arquivo aqui e confira a lista.</li>
            <li>Repita quando quiser: plantão já lançado não entra duas vezes, só atualiza se foi pago ou mudou de valor.</li>
          </ol>
          <button type="button" className={`${btnCls} w-full sm:w-fit`} onClick={() => input.current?.click()}>
            <FileUp size={18} aria-hidden /> Escolher arquivo
          </button>
        </>
      )}

      <div role="status" className="empty:hidden">
        {done && (
          <Callout tone="ok" icon={Check} title={done}>
            As entradas já contam nas receitas e nos impostos do mês.
          </Callout>
        )}
      </div>
      {error && (
        <div role="alert">
          <Callout tone="danger" icon={AlertTriangle} title={error} />
        </div>
      )}

      {table && columns && (
        <>
          {missing.length > 0 && (
            <Callout tone="warn" icon={AlertTriangle} title="Me ajude com as colunas">
              Não reconheci {missing.map((k) => SHIFT_FIELDS[k].toLowerCase()).join(" nem ")}. Escolha abaixo qual coluna é.
            </Callout>
          )}
          <Extras key={missing.length ? "abrir" : "ok"} label="Conferir colunas" open={missing.length > 0}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(Object.keys(SHIFT_FIELDS) as ShiftField[]).map((k) => (
                <Field key={k} label={SHIFT_FIELDS[k]}>
                  <select
                    className={inputCls}
                    value={columns[k] ?? ""}
                    disabled={pending}
                    onChange={(e) => {
                      const c = { ...columns, [k]: e.target.value === "" ? null : Number(e.target.value) };
                      setColumns(c);
                      check(table, c, fallback);
                    }}
                  >
                    <option value="">Não tem</option>
                    {table.header.map((h, i) => (
                      <option key={i} value={i}>
                        {h || `Coluna ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
              <Field label="Quando não diz se foi pago">
                <select
                  className={inputCls}
                  value={fallback}
                  disabled={pending}
                  onChange={(e) => {
                    const f = e.target.value as "pago" | "pendente";
                    setFallback(f);
                    check(table, columns, f);
                  }}
                >
                  <option value="pendente">Lançar como a receber</option>
                  <option value="pago">Lançar como recebido</option>
                </select>
              </Field>
            </div>
          </Extras>

          {pending && plan.length === 0 && <p className="text-sm text-muted">Conferindo com o que já está lançado…</p>}
          {!pending && !error && missing.length === 0 && plan.length === 0 && <Empty>Nenhum plantão com data e valor nesse arquivo. Confira as colunas acima.</Empty>}

          {plan.length > 0 && (
            <ul className="divide-y divide-line border-y border-line">
              {plan.map((p, i) => {
                const same = p.action === "igual";
                return (
                  <li key={i}>
                    <label className={`flex min-h-12 items-center gap-3 py-2 text-sm ${same ? "text-muted" : "cursor-pointer"}`}>
                      <input
                        type="checkbox"
                        className="size-5 shrink-0 accent-[var(--brand)]"
                        checked={!same && !off.has(i)}
                        disabled={same || pending}
                        onChange={() =>
                          setOff((s) => {
                            const n = new Set(s);
                            if (!n.delete(i)) n.add(i);
                            return n;
                          })
                        }
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block leading-snug font-medium break-words">{p.description}</span>
                        <span className="text-xs text-muted">
                          {p.status === "pago" ? "recebido" : "a receber"} em {shortDate(p.occurred_on)}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <span className="font-semibold tabular-nums">{formatMoney(p.amount)}</span>
                        <Badge tone={ACTION[p.action].tone}>{ACTION[p.action].label}</Badge>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
          {skipped > 0 && plan.length > 0 && (
            <p className="text-xs text-muted">
              {skipped} {skipped === 1 ? "linha sem data ou valor ficou" : "linhas sem data ou valor ficaram"} de fora (totais, por exemplo).
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {chosen.length > 0 && (
              <button type="button" className={`${btnCls} max-sm:w-full`} disabled={pending} onClick={launch}>
                {pending ? "Lançando…" : `Lançar ${chosen.length} (${formatMoney(total)})`}
              </button>
            )}
            <button type="button" className={`${btnGhostCls} max-sm:w-full`} disabled={pending} onClick={reset}>
              {plan.length > 0 && chosen.length === 0 ? "Fechar" : "Cancelar"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}


/* Plantões vindos do arquivo exportado pelo Meu Plantão (ou app parecido): regras puras, sem banco. */

export const SHIFT_CATEGORY = "Plantão";
export const MAX_SHIFTS = 1000;

export type ShiftField = "date" | "place" | "amount" | "status" | "payDate";
export type ShiftColumns = Record<ShiftField, number | null>;

export const SHIFT_FIELDS: Record<ShiftField, string> = {
  date: "Data do plantão",
  place: "Local",
  amount: "Valor",
  status: "Situação (pago ou não)",
  payDate: "Data do pagamento",
};

/** Um plantão pronto para virar entrada. `payDateKnown`: o arquivo disse quando o dinheiro entra. */
export type ShiftEntry = { description: string; amount: number; occurred_on: string; status: "pago" | "pendente"; payDateKnown: boolean };

export type ExistingShift = { id: string; description: string | null; amount: number; occurred_on: string; status: "pago" | "pendente" };

export type PlannedShift = ShiftEntry & { action: "novo" | "atualiza" | "igual"; id?: string };

const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9$]+/g, " ")
    .trim();

/* ------------------------------ Leitura do CSV ------------------------------ */

function splitCsv(text: string, sep: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && cell.trim() === "") {
      cell = "";
      quoted = true;
    } else if (c === sep) {
      row.push(cell.trim());
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell.trim()]);
  return rows.filter((r) => r.some(Boolean));
}

/** Descobre o separador (; , ou tab) pelo que divide mais linhas em mais de uma coluna. */
export function parseCsv(text: string) {
  const clean = text.replace(/^\ufeff/, "").replace(/^sep=.\r?\n/i, "");
  const options = [";", "\t", ","].map((sep) => splitCsv(clean, sep));
  const score = (rows: string[][]) => rows.filter((r) => r.length > 1).length * 100 + Math.max(0, ...rows.map((r) => r.length));
  return options.reduce((best, rows) => (score(rows) > score(best) ? rows : best));
}

/* ------------------------------ Datas e valores ------------------------------ */

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function iso(y: number, m: number, d: number) {
  if (y < 100) y += 2000;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (y < 2000 || y > 2100 || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return t.toISOString().slice(0, 10);
}

/** Aceita 05/12/2026, 5/12/26, 2026-12-05T19:00, "5 de dez. de 2026" e o número de série do Excel. */
export function parseDate(value: string | undefined): string | null {
  const v = (value ?? "").trim();
  let m = v.match(/(?:^|\D)(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = v.match(/(?:^|\D)(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/);
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = plain(v).match(/(?:^| )(\d{1,2}) (?:de )?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]* (?:de )?(\d{4})/);
  if (m) return iso(+m[3], MONTHS.indexOf(m[2]) + 1, +m[1]);
  if (/^\d{5}(\.\d+)?$/.test(v)) {
    const n = Math.floor(Number(v));
    if (n > 36526 && n < 73050) return new Date(Date.UTC(1899, 11, 30 + n)).toISOString().slice(0, 10);
  }
  return null;
}

/** Aceita "R$ 1.234,56", "1,234.56", "1234.5" e "1.200". */
export function parseAmount(value: string | undefined): number | null {
  let v = (value ?? "").replace(/R\$|\s/gi, "");
  if (!/^-?[\d.,]+$/.test(v)) return null;
  const comma = v.lastIndexOf(",");
  const dot = v.lastIndexOf(".");
  if (comma > dot) v = v.replace(/\./g, "").replace(",", ".");
  else if (comma >= 0) v = v.replace(/,/g, "");
  else if (/^\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, "");
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n < 1e9 ? Math.round(n * 100) / 100 : null;
}

/** "Pago", "Recebido", "Sim" → pago; "Não pago", "A receber", "Atrasado" → pendente. */
export function parseStatus(value: string | undefined): "pago" | "pendente" | null {
  const v = plain(value ?? "");
  if (!v) return null;
  if (/\b(nao|a receber|a pagar|pendente|previsto|aberto|atrasad[oa]|aguardando|agendado|false|parcial|0)\b/.test(v)) return "pendente";
  if (/\b(pag[oa]|recebid[oa]|quitad[oa]|sim|true|ok|1)\b/.test(v)) return "pago";
  return null;
}

/* ----------------------------- Colunas do arquivo ----------------------------- */

const HINTS: Record<ShiftField, RegExp[]> = {
  payDate: [/^(data|dia|previsao)( \w+)* (pagamento|recebimento|pgto|vencimento)/, /^(vencimento|pago em|recebido em)$/],
  status: [/^(status|situacao)/, /^(pago|recebido|foi pago)$/, /status|situacao/],
  date: [/^(data|dia)( do)? plantao/, /^(data|dia)$/, /^(data|dia|inicio|entrada)\b/, /\bdata\b/],
  place: [/^(local|hospital|unidade|instituicao|lugar|clinica)\b/, /local|hospital|unidade|instituicao|plantao/, /^(nome|titulo|descricao)/],
  amount: [/^valor( total| liquido| a receber| do plantao)?( r\$)?$/, /^valor(?!.*hora)/, /^(total|r\$|remuneracao|bruto|liquido|recebimento)/],
};

function guess(header: string[]): ShiftColumns {
  const names = header.map(plain);
  const cols: ShiftColumns = { date: null, place: null, amount: null, status: null, payDate: null };
  const used = new Set<number>();
  for (const field of Object.keys(HINTS) as ShiftField[]) {
    for (const hint of HINTS[field]) {
      const i = names.findIndex((n, k) => !used.has(k) && hint.test(n));
      if (i < 0) continue;
      cols[field] = i;
      used.add(i);
      break;
    }
  }
  return cols;
}

export type ShiftTable = { header: string[]; rows: string[][]; columns: ShiftColumns };

/** Acha a linha de títulos (relatórios costumam ter um cabeçalho antes) e sugere as colunas. */
export function readTable(all: string[][]): ShiftTable | null {
  let best: { at: number; columns: ShiftColumns; score: number } | null = null;
  for (let at = 0; at < Math.min(all.length, 20); at++) {
    if (all[at].filter(Boolean).length < 2) continue;
    // Uma linha com data ou valor já é plantão, não título.
    if (all[at].some((c) => parseDate(c) || parseAmount(c))) continue;
    const columns = guess(all[at]);
    const found = Object.values(columns).filter((v) => v !== null).length;
    const score = found + (columns.date !== null ? 1 : 0) + (columns.amount !== null ? 1 : 0);
    if (!best || score > best.score) best = { at, columns, score };
  }
  if (!best) return null;
  return { header: all[best.at], rows: all.slice(best.at + 1), columns: best.columns };
}

/* ------------------------------ Plantão → entrada ------------------------------ */

const br = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const SUFFIX = /, plantão de \d{2}\/\d{2}\/\d{4}$/;

/** O texto guarda o local e o dia do plantão: é por ele que o app reconhece o mesmo plantão depois. */
export const shiftDescription = (place: string, date: string) => `${place.replace(/\s+/g, " ").trim().slice(0, 200) || SHIFT_CATEGORY}, plantão de ${br(date)}`;
export const shiftPlace = (description: string | null) => (description ?? "").replace(SUFFIX, "").trim() || SHIFT_CATEGORY;

/** Converte as linhas do arquivo. `skipped` conta as que não têm data ou valor (totais, linhas vazias). */
export function toEntries(rows: string[][], c: ShiftColumns, fallback: "pago" | "pendente") {
  const entries: ShiftEntry[] = [];
  let skipped = 0;
  const at = (r: string[], i: number | null) => (i === null ? undefined : r[i]);
  for (const r of rows) {
    const day = parseDate(at(r, c.date));
    const amount = parseAmount(at(r, c.amount));
    if (!day || !amount) {
      skipped++;
      continue;
    }
    const paidOn = parseDate(at(r, c.payDate));
    entries.push({
      description: shiftDescription(at(r, c.place) ?? "", day),
      amount,
      // Dinheiro entra no dia do pagamento; sem essa data, vale o dia do plantão.
      occurred_on: paidOn ?? day,
      payDateKnown: paidOn !== null,
      status: parseStatus(at(r, c.status)) ?? fallback,
    });
  }
  return { entries, skipped };
}

/**
 * Compara com o que já está lançado para não repetir: mesmo local e mesmo dia é o
 * mesmo plantão. Dois plantões no mesmo dia e local casam um a um, primeiro pelo valor.
 * Uma entrada já recebida nunca volta a pendente, e a data lançada só muda se o
 * arquivo trouxer a data do pagamento.
 */
export function planShifts(entries: ShiftEntry[], existing: ExistingShift[]): PlannedShift[] {
  const free = new Map<string, ExistingShift[]>();
  for (const e of existing) {
    const k = plain(e.description ?? "");
    free.set(k, [...(free.get(k) ?? []), e]);
  }
  const match = new Map<ShiftEntry, ExistingShift>();
  const take = (entry: ShiftEntry, same: (x: ExistingShift) => boolean) => {
    if (match.has(entry)) return;
    const list = free.get(plain(entry.description)) ?? [];
    const i = list.findIndex(same);
    if (i >= 0) match.set(entry, list.splice(i, 1)[0]);
  };
  for (const e of entries) take(e, (x) => x.amount === e.amount && x.status === e.status && x.occurred_on === e.occurred_on);
  for (const e of entries) take(e, (x) => x.amount === e.amount);
  for (const e of entries) take(e, () => true);

  return entries.map((e) => {
    const old = match.get(e);
    if (!old) return { ...e, action: "novo" };
    const keep = old.status === "pago" && e.status === "pendente";
    const next: ShiftEntry = {
      ...e,
      status: keep ? "pago" : e.status,
      occurred_on: keep || !e.payDateKnown ? old.occurred_on : e.occurred_on,
    };
    const same = old.amount === next.amount && old.status === next.status && old.occurred_on === next.occurred_on;
    return { ...next, id: old.id, action: same ? "igual" : "atualiza" };
  });
}

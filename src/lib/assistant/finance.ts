import "server-only";
import { LEDGERS, keys } from "@/lib/options";
import { isValidMonth } from "@/lib/dates";
import { parseFinanceProfile } from "@/lib/finance/profile";
import { REGIMES } from "@/lib/finance/tax";
import { estimateTax, workIncome } from "@/lib/finance/view";
import { day, InputError, rpc, text, type Obj } from "./shared";

/*
 * Ferramentas de finanças do Muse. As regras do banco estão na migração
 * 20261229000000_muse_financas.sql. Gasto fixo é uma linha de fixed_bills (a
 * mesma da tela Contas): aparece todo mês como "previsto" até ser encerrado.
 */

const BOOKS = keys(LEDGERS);
const KINDS = ["receita", "despesa"];
const STATUS = ["pago", "pendente"];

const MONTH = { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" };
const BOOK = { type: "string", enum: BOOKS, description: "pessoal = Pessoal (inclui plantões); glow = Glow Girls; agencia = Agência; daily = Daily" };
const KIND = { type: "string", enum: KINDS };

const FIELDS = {
  descricao: { type: "string", maxLength: 300, description: "Curta. Ex.: Aluguel, Plantão UPA (até 120 caracteres em gasto fixo)" },
  valor: { type: "number", exclusiveMinimum: 0, description: "Em reais, sempre positivo. Ex.: 1250.90" },
  data: { type: "string", description: "AAAA-MM-DD" },
  livro: BOOK,
  categoria: {
    type: ["string", "null"],
    maxLength: 80,
    description: "Ex.: Moradia, Alimentação, Transporte. Receita de trabalho médico: Plantão, Consultas, Procedimentos ou Honorários (entram no cálculo do imposto)",
  },
  tipo: KIND,
  status: { type: "string", enum: STATUS, description: "pago (ou recebido) ou pendente" },
  dia_vencimento: { type: "integer", minimum: 1, maximum: 31, description: "Dia do mês em que o gasto fixo vence" },
};

const ID = { type: "string", format: "uuid", description: "id que vem em listar_lancamentos" };

export const FINANCE_TOOLS = [
  {
    name: "listar_lancamentos",
    title: "Listar lançamentos",
    description:
      "Lê receitas e despesas de um mês no Duda OS, com os ids usados para editar ou excluir. Gastos fixos ainda não lançados no mês vêm com status previsto. Devolve até 200.",
    inputSchema: {
      type: "object",
      properties: { mes: { ...MONTH, description: "AAAA-MM. Padrão: mês atual" }, livro: BOOK, tipo: KIND },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "criar_lancamento",
    title: "Criar lançamento",
    description:
      "Lança uma receita ou despesa. Para gasto fixo (aluguel, assinatura…), envie recorrente: true e dia_vencimento: ele aparece todo mês até ser encerrado. Se ela não disse o livro e não dá para saber, pergunte.",
    inputSchema: {
      type: "object",
      properties: {
        ...FIELDS,
        data: { type: "string", description: "AAAA-MM-DD. Padrão: hoje. Em gasto fixo, a partir de quando ele vale" },
        status: { type: "string", enum: STATUS, description: "Padrão: pago, ou pendente se a data for futura. Em gasto fixo, envie pago só se ela já pagou o deste mês" },
        recorrente: { type: "boolean", description: "true só se ela disse que se repete todo mês" },
      },
      required: ["descricao", "valor", "tipo", "livro"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "atualizar_lancamento",
    title: "Atualizar lançamento",
    description:
      "Muda um lançamento. Envie só os campos que mudam. Com o id de um gasto fixo (recorrente_id): se enviar mes, data ou status, muda só aquele mês (ex.: marcar como pago); sem eles, muda o gasto fixo em todos os meses que ainda não foram lançados.",
    inputSchema: {
      type: "object",
      properties: { id: ID, ...FIELDS, mes: { ...MONTH, description: "AAAA-MM. Só para gasto fixo: muda apenas esse mês" } },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "excluir_lancamento",
    title: "Excluir lançamento ou encerrar gasto fixo",
    description:
      "Com o id de um lançamento, exclui só ele. Com o id de um gasto fixo (recorrente_id), encerra: ele para de aparecer e os meses já lançados ficam. Confirme com ela antes.",
    inputSchema: { type: "object", properties: { id: ID }, required: ["id"], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "resumo_financeiro",
    title: "Resumo financeiro do mês",
    description:
      "Receitas, despesas, impostos a separar e sobra do mês em cada livro (Pessoal, Glow Girls, Agência, Daily). Conta o mês inteiro: o que já foi pago, o pendente e os gastos fixos previstos.",
    inputSchema: {
      type: "object",
      properties: { mes: { ...MONTH, description: "AAAA-MM. Padrão: mês atual" } },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

export const FINANCE_DB_ERRORS: Record<string, string> = {
  assistant_txn_not_found: "Não achei esse lançamento. Ele pode ter sido excluído ou encerrado. Liste de novo para pegar o id.",
  assistant_bill_fixed_fields: "Em gasto fixo o tipo é sempre despesa, e o livro só muda no gasto fixo inteiro (use o recorrente_id, sem mes, data nem status).",
  assistant_bill_ledger: "Este gasto fixo já tem meses lançados neste livro. Para mudar de livro, encerre-o e crie outro no livro certo.",
  assistant_bill_other_month: "A data de um gasto fixo já lançado precisa ficar no mesmo mês.",
  assistant_due_day_only_for_bill: "dia_vencimento só muda no gasto fixo inteiro: use o recorrente_id, sem mes, data nem status.",
  assistant_month_only_for_bill: "mes só vale com o id de um gasto fixo. Para este lançamento, use data.",
  assistant_debt_payment: "Este lançamento é o pagamento de uma dívida. Para não errar o saldo, a Maria precisa ajustar em Finanças → Contas, no app.",
};

function choice(v: unknown, name: string, options: readonly string[]) {
  if (!options.includes(v as string)) throw new InputError(`${name} precisa ser: ${options.join(", ")}.`);
  return v as string;
}

/** "2027-01" → "2027-01-01". */
function month(v: unknown) {
  if (v === undefined || v === null || v === "") return null;
  if (!isValidMonth(v)) throw new InputError(`mes inválido: "${String(v)}". Use AAAA-MM.`);
  return `${v}-01`;
}

function entryId(v: unknown) {
  if (typeof v !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v)) {
    throw new InputError("id inválido. Use o id que vem em listar_lancamentos.");
  }
  return v;
}

/** Só passa adiante os campos enviados, já conferidos. null só apaga a categoria. */
function entryFields(raw: Obj): Obj {
  const out: Obj = {};
  const sent = (name: string) => raw[name] !== undefined && raw[name] !== null && raw[name] !== "";
  if (raw.descricao !== undefined) {
    out.descricao = text(raw.descricao, "descricao", 300);
    if (!out.descricao) throw new InputError("descricao não pode ficar vazia.");
  }
  if (raw.valor !== undefined) {
    const n = typeof raw.valor === "number" ? Math.round(raw.valor * 100) / 100 : NaN;
    if (!(n > 0 && n < 1e10)) throw new InputError("valor precisa ser um número maior que zero, em reais. Ex.: 1250.90");
    out.valor = n;
  }
  if (sent("data")) out.data = day(raw.data);
  if (sent("livro")) out.livro = choice(raw.livro, "livro", BOOKS);
  if (sent("tipo")) out.tipo = choice(raw.tipo, "tipo", KINDS);
  if (sent("status")) out.status = choice(raw.status, "status", STATUS);
  if (raw.categoria !== undefined) out.categoria = sent("categoria") ? text(raw.categoria, "categoria", 80) || null : null;
  if (sent("dia_vencimento")) {
    const d = raw.dia_vencimento as number;
    if (!Number.isInteger(d) || d < 1 || d > 31) throw new InputError("dia_vencimento vai de 1 a 31.");
    out.dia_vencimento = d;
  }
  return out;
}

type Book = { livro: keyof typeof LEDGERS; recebido: number; a_receber: number; pago: number; a_pagar: number; fixos_previstos: number };
type Summary = { mes: string; livros: Book[]; receitas_pessoais: { category: string | null; amount: number }[]; perfil: unknown };

const cents = (n: number) => Math.round(n * 100) / 100;

/** Mesma conta da tela Finanças, mais os gastos fixos que ainda não foram lançados. */
function buildSummary(s: Summary) {
  const profile = parseFinanceProfile(s.perfil);
  const work = workIncome(s.receitas_pessoais.map((r) => ({ ...r, kind: "receita" as const, ledger: "pessoal" })), profile);
  const tax = estimateTax(work, profile);
  return {
    mes: s.mes,
    livros: s.livros.map((b) => {
      const personal = b.livro === "pessoal";
      const income = cents(b.recebido + b.a_receber);
      const expense = cents(b.pago + b.a_pagar + b.fixos_previstos);
      const reserve = personal ? (tax?.total ?? 0) : null;
      return {
        livro: b.livro,
        nome: LEDGERS[b.livro],
        receitas: { total: income, recebido: b.recebido, a_receber: b.a_receber },
        despesas: { total: expense, pago: b.pago, a_pagar: b.a_pagar, fixos_previstos: b.fixos_previstos },
        impostos_a_separar: reserve,
        sobra: cents(income - expense - (reserve ?? 0)),
      };
    }),
    impostos: {
      regime: REGIMES[profile.regime],
      receita_de_trabalho: cents(work),
      observacao:
        "Estimativa, não substitui a contadora. Só o livro Pessoal tem cálculo, sobre as receitas de trabalho médico; nos outros, impostos_a_separar é null e a sobra não desconta imposto.",
    },
  };
}

/** Devolve undefined quando o nome não é de uma ferramenta de finanças. */
export async function callFinanceTool(key: string, name: string, args: Obj): Promise<unknown> {
  switch (name) {
    case "listar_lancamentos":
      return rpc("assistant_list_transactions", {
        p_key: key,
        p_month: month(args.mes),
        p_ledger: args.livro == null ? null : choice(args.livro, "livro", BOOKS),
        p_kind: args.tipo == null ? null : choice(args.tipo, "tipo", KINDS),
      });
    case "criar_lancamento": {
      const entry = entryFields(args);
      for (const f of ["descricao", "valor", "tipo", "livro"]) if (!entry[f]) throw new InputError(`Falta ${f}.`);
      if (args.recorrente != null && typeof args.recorrente !== "boolean") throw new InputError("recorrente precisa ser true ou false.");
      const recurring = args.recorrente === true;
      const fixed = recurring && entry.tipo === "despesa";
      if (entry.dia_vencimento && !recurring) throw new InputError("Para repetir todo mês no dia_vencimento, envie recorrente: true.");
      if (fixed && !entry.dia_vencimento && !entry.data) throw new InputError("Gasto fixo precisa de dia_vencimento. Pergunte a ela em que dia vence.");
      if (fixed && (entry.descricao as string).length > 120) throw new InputError("descricao de gasto fixo vai até 120 caracteres.");
      const out = (await rpc("assistant_add_transaction", { p_key: key, p_entry: { ...entry, recorrente: recurring } })) as Obj;
      if (out.ja_existia) {
        return { ...out, aviso: fixed ? "Já existe um gasto fixo ativo com esse nome nesse livro. Nada foi criado; para mudar, use atualizar_lancamento." : "Um lançamento igual foi criado há menos de 2 minutos. Nada foi duplicado." };
      }
      if (recurring && !fixed) return { ...out, aviso: "Receita não se repete sozinha: ficou marcada como recorrente, mas só este mês foi lançado." };
      return out;
    }
    case "atualizar_lancamento": {
      const patch = entryFields(args);
      const only = month(args.mes);
      if (Object.keys(patch).length === 0) throw new InputError("Envie pelo menos um campo para mudar.");
      if (only && patch.data && !(patch.data as string).startsWith(only.slice(0, 7))) throw new InputError("data precisa ser dentro de mes.");
      return rpc("assistant_update_transaction", { p_key: key, p_id: entryId(args.id), p_patch: patch, p_month: only });
    }
    case "excluir_lancamento": {
      const out = (await rpc("assistant_delete_transaction", { p_key: key, p_id: entryId(args.id) })) as Obj;
      if (out.gasto_fixo_continua) return { ...out, aviso: "O gasto fixo continua ativo e volta a aparecer como previsto. Para encerrar, use excluir_lancamento com o recorrente_id." };
      return out;
    }
    case "resumo_financeiro":
      return buildSummary((await rpc("assistant_finance_summary", { p_key: key, p_month: month(args.mes) })) as Summary);
    default:
      return undefined;
  }
}

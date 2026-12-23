import "server-only";
import { addDays } from "@/lib/dates";
import { getAi, pickText } from "@/lib/ideas/ai";
import { IDEA_CATEGORY, type IdeaCategory } from "@/lib/ideas/options";
import { LEDGERS } from "@/lib/options";
import { CATEGORIES } from "@/lib/finance/categories";

/*
 * Inbox que se organiza sozinha: para cada captura, a IA decide para onde ela
 * vai (tarefa, ideia, projeto, meta, biblioteca ou despesa), em qual área, e
 * tira data, horário, prioridade e valor quando a Maria escreveu.
 */
const MODEL = "@cf/openai/gpt-oss-120b";

export const INBOX_DESTINATIONS = ["tarefa", "ideia", "projeto", "meta", "biblioteca", "despesa"] as const;
export type InboxDestination = (typeof INBOX_DESTINATIONS)[number];
type Ledger = keyof typeof LEDGERS;

export type InboxDecision = {
  destination: InboxDestination;
  title: string;
  details: string | null;
  category: IdeaCategory;
  priority: 1 | 2 | 3 | 4;
  due_date: string | null;
  time: string | null;
  amount: number | null;
  ledger: Ledger;
  expense_category: string | null;
};

const WEEKDAY = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" });

function calendar(today: string) {
  return Array.from({ length: 15 }, (_, i) => {
    const d = addDays(today, i);
    const label = i === 0 ? " (hoje)" : i === 1 ? " (amanhã)" : "";
    return `${d} = ${WEEKDAY.format(new Date(`${d}T12:00:00Z`))}${label}`;
  }).join("\n");
}

const expenseCats = (Object.keys(CATEGORIES) as Ledger[])
  .map((l) => `${l}: ${CATEGORIES[l].despesa.join(", ")}`)
  .join("\n");

function system(today: string, hint: string | null) {
  return `Você organiza o que a Maria (Duda) jogou na Inbox do app dela. Decida para onde cada captura vai.

Contexto da vida dela: é médica e estuda para a residência; tem o Instagram "Daily by Duda" (criadora de conteúdo); a Glow Girls (clube/comunidade de meninas com encontros, Glow Passaport, parceiros); uma agência de marketing; finanças pessoais e das empresas; saúde, fé, casa e lazer.

Calendário (fuso de Fortaleza):
${calendar(today)}
${hint ? `\nEla marcou o tipo como "${hint}": respeite, a não ser que não faça sentido.\n` : ""}
destino:
- tarefa: algo concreto a fazer, um lembrete, alguém para contatar, algo para pesquisar ("pesquisar cursos…" é tarefa).
- ideia: ideia solta, de conteúdo ou de negócio, reflexão, algo para pensar depois.
- projeto: algo grande, com várias etapas ("organizar o encontro de março", "lançar o curso").
- meta: objetivo de médio/longo prazo ("passar na residência", "juntar 20 mil").
- biblioteca: link, livro, curso, artigo, referência ou anotação para guardar.
- despesa: um gasto que já aconteceu, com valor em reais ("gastei 50 no uber"). Sem valor, não é despesa.

Regras:
- Não invente nada que ela não escreveu.
- titulo: curto e claro, até 80 caracteres, sem ponto final. Tarefa começa com verbo no infinitivo.
- detalhes: só o que não cabe no título; senão, string vazia.
- categoria (área): daily, glow, agencia, estudos, carreira (medicina, trabalho, plantão, cursos para médica), financas, saude, fe, casa, lazer, pessoal ou outro.
- prioridade: 1 só se ela disse que é urgente/importante; 4 se "algum dia"/"quando der"; 3 se pouco importante; senão 2.
- data: AAAA-MM-DD só se ela falou um dia ou prazo; senão, string vazia. hora: HH:MM só se ela falou um horário; senão, string vazia.
- valor: só para despesa, número em reais (ex.: 49.9); senão 0.
- livro: de quem é o gasto: pessoal, glow, agencia ou daily. Use pessoal na dúvida.
- categoria_gasto: só para despesa, uma destas do livro escolhido; senão, string vazia.
${expenseCats}
Responda só com JSON.`;
}

const SCHEMA = {
  type: "object",
  properties: {
    destino: { type: "string", enum: [...INBOX_DESTINATIONS] },
    titulo: { type: "string" },
    detalhes: { type: "string" },
    categoria: { type: "string", enum: Object.keys(IDEA_CATEGORY) },
    prioridade: { type: "integer", enum: [1, 2, 3, 4] },
    data: { type: "string" },
    hora: { type: "string" },
    valor: { type: "number" },
    livro: { type: "string", enum: Object.keys(LEDGERS) },
    categoria_gasto: { type: "string" },
  },
  required: ["destino", "titulo", "detalhes", "categoria", "prioridade", "data", "hora", "valor", "livro", "categoria_gasto"],
};

/** Normaliza a resposta do modelo (nunca confia no formato). */
export function normalizeDecision(out: unknown, today: string, body: string): InboxDecision | null {
  let data = pickText(out);
  if (typeof data === "string") data = JSON.parse(data.slice(data.indexOf("{"), data.lastIndexOf("}") + 1));
  const r = (data ?? {}) as Record<string, unknown>;
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

  let destination = s(r.destino, 20) as InboxDestination;
  if (!INBOX_DESTINATIONS.includes(destination)) return null;
  const raw = s(r.titulo, 300).replace(/\.$/, "") || body.split("\n")[0].slice(0, 300);
  const title = raw.charAt(0).toUpperCase() + raw.slice(1);
  const category = s(r.categoria, 20) as IdeaCategory;
  const p = Number(r.prioridade);
  const d = s(r.data, 10);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && d >= addDays(today, -366) && d <= addDays(today, 366 * 5);
  const h = s(r.hora, 5).padStart(5, "0");
  const amount = typeof r.valor === "number" && r.valor > 0 && r.valor < 10_000_000 ? Math.round(r.valor * 100) / 100 : null;
  const ledger = (s(r.livro, 20) in LEDGERS ? s(r.livro, 20) : "pessoal") as Ledger;
  const expCat = s(r.categoria_gasto, 60);
  if (destination === "despesa" && !amount) destination = "tarefa";

  const details = s(r.detalhes, 2000);
  return {
    destination,
    title,
    // Guarda o texto original quando o título encurtou bastante, para não perder nada.
    details: details || (body.trim() !== title && body.length > title.length + 20 ? body.slice(0, 5000) : null),
    category: category in IDEA_CATEGORY ? category : "outro",
    priority: (p >= 1 && p <= 4 ? Math.round(p) : 2) as InboxDecision["priority"],
    due_date: validDate ? d : null,
    time: validDate && /^([01]\d|2[0-3]):[0-5]\d$/.test(h) ? h : null,
    amount: destination === "despesa" ? amount : null,
    ledger,
    expense_category: destination === "despesa" && CATEGORIES[ledger].despesa.includes(expCat) ? expCat : null,
  };
}

export async function decideInbox(body: string, today: string, hint: string | null): Promise<InboxDecision | null> {
  const ai = await getAi();
  const out = await ai.run(MODEL, {
    messages: [
      { role: "system", content: system(today, hint) },
      { role: "user", content: body.slice(0, 5000) },
    ],
    response_format: { type: "json_schema", json_schema: SCHEMA },
    max_tokens: 2000,
  });
  return normalizeDecision(out, today, body);
}

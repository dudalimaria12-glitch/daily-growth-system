import "server-only";
import { getAi, pickText } from "@/lib/ideas/ai";
import { IDEA_CATEGORY, type IdeaCategory } from "@/lib/ideas/options";
import { addDays } from "@/lib/dates";

/*
 * Afazeres falados: o mesmo Whisper da aba Ideias transcreve, e o modelo de
 * texto transforma a fala em uma lista de tarefas (com área, prioridade e,
 * quando ela disser, data e horário).
 */
const ORGANIZE_MODEL = "@cf/openai/gpt-oss-120b";

export type OrganizedTask = {
  title: string;
  details: string | null;
  category: IdeaCategory;
  priority: 1 | 2 | 3 | 4;
  due_date: string | null;
  time: string | null;
};

const WEEKDAY = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" });

/** Os próximos 14 dias com o dia da semana, para a IA não errar "sexta", "amanhã" etc. */
function calendar(today: string) {
  return Array.from({ length: 15 }, (_, i) => {
    const d = addDays(today, i);
    const label = i === 0 ? " (hoje)" : i === 1 ? " (amanhã)" : "";
    return `${d} = ${WEEKDAY.format(new Date(`${d}T12:00:00Z`))}${label}`;
  }).join("\n");
}

function system(today: string) {
  return `Você transforma em lista de afazeres o que a Maria (Duda) falou em voz alta. O texto é uma transcrição de áudio: pode ter erros, repetições e vícios de fala ("tipo", "né", "aí").

Contexto da vida dela: é médica e estuda para a residência; tem o Instagram "Daily by Duda" (criadora de conteúdo); a Glow Girls (clube/comunidade de meninas com encontros, Glow Passaport, parceiros); uma agência de marketing; finanças pessoais e das empresas; saúde, fé, casa e lazer.

Calendário (fuso de Fortaleza):
${calendar(today)}

Regras:
- Cada coisa a fazer vira um item. Se ela listou várias, separe todas. Se for uma só, devolva um item.
- Não invente tarefas, detalhes, datas ou horários que ela não disse.
- titulo: começa com verbo no infinitivo ("Ligar para…", "Comprar…", "Pagar…"), curto e claro, até 80 caracteres, sem ponto final.
- detalhes: só informações extras que ela deu e que não estão no título (quem, onde, quanto, o que levar), em 1 a 3 frases. Não repita o título nem a data. Na dúvida, string vazia.
- categoria: daily (Instagram Daily), glow (Glow Girls), agencia, estudos, carreira (medicina, trabalho, plantão), financas (contas, pagamentos, impostos), saude, fe, casa (compras, mercado, limpeza, manutenção), lazer, pessoal ou outro.
- prioridade: 1 só se ela disse que é urgente, importante ou prioridade; 4 se disse "algum dia", "quando der", "sem pressa"; 3 se disse que é pouco importante; em qualquer outro caso, 2.
- data: AAAA-MM-DD só se ela falou um dia ou prazo ("amanhã", "sexta", "dia 20", "até semana que vem" = a segunda-feira seguinte). Use o calendário acima. Senão, string vazia.
- hora: HH:MM (24h) só se ela falou um horário; senão, string vazia.
Responda só com JSON.`;
}

const SCHEMA = {
  type: "object",
  properties: {
    afazeres: {
      type: "array",
      items: {
        type: "object",
        properties: {
          titulo: { type: "string" },
          detalhes: { type: "string" },
          categoria: { type: "string", enum: Object.keys(IDEA_CATEGORY) },
          prioridade: { type: "integer", enum: [1, 2, 3, 4] },
          data: { type: "string" },
          hora: { type: "string" },
        },
        required: ["titulo", "detalhes", "categoria", "prioridade", "data", "hora"],
      },
    },
  },
  required: ["afazeres"],
};

type Raw = { titulo?: unknown; detalhes?: unknown; categoria?: unknown; prioridade?: unknown; data?: unknown; hora?: unknown };

const plain = (v: string) => v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Detalhe que só repete o título com outras palavras não ajuda: descarta. */
function echoesTitle(details: string, title: string) {
  if (!details) return true;
  const d = plain(details);
  const words = plain(title).split(/\W+/).filter((w) => w.length > 3);
  return words.length > 0 && words.every((w) => d.includes(w)) && details.length < title.length * 1.8;
}

/** Normaliza o que o modelo devolveu (nunca confia no formato). */
export function normalizeTasks(out: unknown, today: string): OrganizedTask[] {
  let data = pickText(out);
  if (typeof data === "string") {
    const json = data.slice(data.indexOf("{"), data.lastIndexOf("}") + 1);
    data = JSON.parse(json);
  }
  const list = ((data as { afazeres?: unknown })?.afazeres ?? []) as Raw[];
  if (!Array.isArray(list)) return [];
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  // Aceita datas de até um ano para trás (lembrete atrasado) e cinco para a frente.
  const minDate = addDays(today, -366);
  const maxDate = addDays(today, 366 * 5);
  return list
    .map((r) => {
      const title = s(r.titulo, 500).replace(/\.$/, "");
      const category = s(r.categoria, 20) as IdeaCategory;
      const p = Number(r.prioridade);
      const d = s(r.data, 10);
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && d >= minDate && d <= maxDate;
      const h = s(r.hora, 5).padStart(5, "0");
      const validTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(h);
      return {
        title,
        details: echoesTitle(s(r.detalhes, 2000), title) ? null : s(r.detalhes, 2000) || null,
        category: category in IDEA_CATEGORY ? category : "outro",
        priority: (p >= 1 && p <= 4 ? Math.round(p) : 2) as OrganizedTask["priority"],
        due_date: validDate ? d : null,
        time: validDate && validTime ? h : null,
      };
    })
    .filter((t) => t.title);
}

export async function organizeTasks(text: string, today: string): Promise<OrganizedTask[]> {
  const ai = await getAi();
  const out = await ai.run(ORGANIZE_MODEL, {
    messages: [
      { role: "system", content: system(today) },
      { role: "user", content: text.slice(0, 20000) },
    ],
    response_format: { type: "json_schema", json_schema: SCHEMA },
    max_tokens: 4000,
  });
  return normalizeTasks(out, today);
}

/** Quando a IA falha, guarda o texto como um afazer só, sem perder nada. */
export function fallbackTask(text: string): OrganizedTask {
  const first = text.split(/(?<=[.!?])\s|\n/)[0] ?? text;
  const title = first.length > 80 ? `${first.slice(0, 77).trimEnd()}…` : first;
  return { title: title || "Afazer", details: text.length > title.length ? text.slice(0, 2000) : null, category: "outro", priority: 2, due_date: null, time: null };
}

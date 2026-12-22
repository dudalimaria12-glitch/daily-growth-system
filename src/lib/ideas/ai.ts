import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { IDEA_CATEGORY, IDEA_KIND, type IdeaCategory, type IdeaKind } from "./options";

/*
 * IA da própria Cloudflare (Workers AI), ligada ao Worker pelo binding "AI"
 * do wrangler.jsonc. Não precisa de chave nem de conta em outro serviço.
 *  - Whisper transcreve o áudio em português.
 *  - Um modelo de texto separa e organiza as ideias em JSON.
 */
const TRANSCRIBE_MODEL = "@cf/openai/whisper-large-v3-turbo";
const ORGANIZE_MODEL = "@cf/openai/gpt-oss-120b";

type Ai = { run: (model: string, input: Record<string, unknown>) => Promise<unknown> };

export async function getAi(): Promise<Ai> {
  const { env } = await getCloudflareContext({ async: true });
  const ai = (env as unknown as { AI?: Ai }).AI;
  if (!ai) throw new Error("A IA da Cloudflare não está ligada a este site (binding AI).");
  return ai;
}

/** Vocabulário que ajuda o Whisper a acertar nomes próprios. */
const VOCAB =
  "Duda, Maria, Daily by Duda, Glow Girls, Glow Passaport, Glow Up, agência, Reels, carrossel, stories, residência, plantão, DAS, Simples Nacional, MEI.";

function toBase64(bytes: Uint8Array) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export async function transcribe(audio: ArrayBuffer): Promise<string> {
  const ai = await getAi();
  const out = (await ai.run(TRANSCRIBE_MODEL, {
    audio: toBase64(new Uint8Array(audio)),
    language: "pt",
    vad_filter: true,
    initial_prompt: VOCAB,
  })) as { text?: string };
  return (out.text ?? "").trim();
}

export type OrganizedIdea = {
  title: string;
  summary: string;
  kind: IdeaKind;
  category: IdeaCategory;
  tags: string[];
  next_step: string | null;
};

const SYSTEM = `Você organiza ideias que a Maria (Duda) falou em voz alta. O texto é uma transcrição de áudio: pode ter erros, repetições e vícios de fala ("tipo", "né", "aí").

Contexto da vida dela: é médica e estuda para a residência; tem o Instagram "Daily by Duda" (criadora de conteúdo); a Glow Girls (clube/comunidade de meninas com encontros, Glow Passaport, parceiros); uma agência de marketing; finanças pessoais e das empresas; saúde, fé, casa e lazer.

Regras:
- Separe cada ideia, tarefa ou lembrete distinto em um item. Se for tudo uma ideia só, devolva um item.
- Não invente nada que ela não disse. Não acrescente objetivos, detalhes ou datas.
- titulo: curto e claro, até 60 caracteres, sem ponto final.
- resumo: o que ela disse, limpo e bem escrito, em 1 a 4 frases, na primeira pessoa (como se fosse ela escrevendo).
- tipo: ideia, tarefa (algo concreto a fazer), lembrete (algo para não esquecer, com data ou prazo), reflexao (pensamento, sentimento, aprendizado) ou pergunta (dúvida para pesquisar).
- categoria: daily (conteúdo para o Instagram Daily), glow (Glow Girls), agencia, estudos, carreira (medicina, trabalho), financas, saude, fe, casa, lazer, pessoal ou outro.
- tags: até 3 palavras-chave em minúsculas, sem #.
- proximo_passo: uma ação pequena e concreta que ela pode fazer, só se fizer sentido; senão, string vazia.
Responda só com JSON.`;

const SCHEMA = {
  type: "object",
  properties: {
    ideias: {
      type: "array",
      items: {
        type: "object",
        properties: {
          titulo: { type: "string" },
          resumo: { type: "string" },
          tipo: { type: "string", enum: Object.keys(IDEA_KIND) },
          categoria: { type: "string", enum: Object.keys(IDEA_CATEGORY) },
          tags: { type: "array", items: { type: "string" } },
          proximo_passo: { type: "string" },
        },
        required: ["titulo", "resumo", "tipo", "categoria", "tags", "proximo_passo"],
      },
    },
  },
  required: ["ideias"],
};

type Raw = { titulo?: unknown; resumo?: unknown; tipo?: unknown; categoria?: unknown; tags?: unknown; proximo_passo?: unknown };

export function pickText(out: unknown): unknown {
  const o = out as { response?: unknown; choices?: { message?: { content?: unknown } }[] };
  return o?.response ?? o?.choices?.[0]?.message?.content ?? out;
}

/** Normaliza o que o modelo devolveu (nunca confia no formato). */
export function normalizeIdeas(out: unknown): OrganizedIdea[] {
  let data = pickText(out);
  if (typeof data === "string") {
    const json = data.slice(data.indexOf("{"), data.lastIndexOf("}") + 1);
    data = JSON.parse(json);
  }
  const list = ((data as { ideias?: unknown })?.ideias ?? []) as Raw[];
  if (!Array.isArray(list)) return [];
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  return list
    .map((r) => {
      const title = s(r.titulo, 200).replace(/\.$/, "");
      const kind = s(r.tipo, 20) as IdeaKind;
      const category = s(r.categoria, 20) as IdeaCategory;
      const tags = Array.isArray(r.tags)
        ? [...new Set(r.tags.map((t) => s(t, 30).toLowerCase().replace(/^#/, "")).filter(Boolean))].slice(0, 3)
        : [];
      return {
        title,
        summary: s(r.resumo, 5000),
        kind: kind in IDEA_KIND ? kind : "ideia",
        category: category in IDEA_CATEGORY ? category : "outro",
        tags,
        next_step: s(r.proximo_passo, 500) || null,
      };
    })
    .filter((i) => i.title);
}

export async function organize(text: string): Promise<OrganizedIdea[]> {
  const ai = await getAi();
  const out = await ai.run(ORGANIZE_MODEL, {
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: text.slice(0, 20000) },
    ],
    response_format: { type: "json_schema", json_schema: SCHEMA },
    max_tokens: 4000,
  });
  return normalizeIdeas(out);
}

/** Quando a IA falha, guarda o texto como uma ideia só, sem perder nada. */
export function fallbackIdea(text: string): OrganizedIdea {
  const first = text.split(/(?<=[.!?])\s|\n/)[0] ?? text;
  const title = first.length > 60 ? `${first.slice(0, 57).trimEnd()}…` : first;
  return { title: title || "Ideia", summary: text.slice(0, 5000), kind: "ideia", category: "outro", tags: [], next_step: null };
}

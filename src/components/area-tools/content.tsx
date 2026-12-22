import { cache } from "react";
import { ChevronRight, Trash2 } from "lucide-react";
import { advanceContent, createContent, deleteContent, updateContent } from "@/lib/actions/areas";
import { shortDate, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { CONTENT_FORMAT, CONTENT_STATUS, keys, type ContentContext } from "@/lib/options";
import { SubmitButton } from "../submit-button";
import { Badge, btnCls, Card, Empty, Extras, Field, inputCls, Options, Stage, Stages, textDangerCls } from "../ui";

type Content = {
  id: string;
  title: string;
  client: string | null;
  pillar: string | null;
  format: string | null;
  objective: string | null;
  status: keyof typeof CONTENT_STATUS;
  publish_on: string | null;
  partner: string | null;
  script: string | null;
  caption: string | null;
  views: number | null;
  likes: number | null;
  saves: number | null;
  shares: number | null;
  learnings: string | null;
};

const PILLARS: Record<ContentContext, string[]> = {
  daily: ["Rotina de médica", "Estudos", "Lifestyle", "Fé", "Autocuidado", "Bastidores"],
  glow: ["Encontros", "Desafios", "Comunidade", "Parcerias", "Glow Up"],
  agencia: ["Educação em saúde", "Autoridade", "Bastidores do consultório", "Depoimentos", "Institucional"],
};

/** Uma busca por tela, dividida entre o funil e o calendário. */
const loadContent = cache(async (context: ContentContext) => {
  const { supabase } = await getDb();
  const { data } = await supabase
    .from("content_items")
    .select("id, title, client, pillar, format, objective, status, publish_on, partner, script, caption, views, likes, saves, shares, learnings")
    .eq("context", context)
    .is("deleted_at", null)
    .order("publish_on", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });
  return (data ?? []) as Content[];
});

/** O que tem data para sair, do mais próximo ao mais distante. Some quando não há nada agendado. */
export async function ContentCalendar({ context }: { context: ContentContext }) {
  const today = todayISO();
  const upcoming = (await loadContent(context)).filter((i) => i.publish_on && i.publish_on >= today && i.status !== "publicado").slice(0, 7);
  if (upcoming.length === 0) return null;
  return (
    <Card title="Próximas publicações">
      <ul className="-my-1 divide-y divide-line text-sm">
        {upcoming.map((i) => (
          <li key={i.id} className="flex flex-wrap items-baseline gap-x-3 py-2.5">
            <span className={`w-24 shrink-0 whitespace-nowrap ${i.publish_on === today ? "font-semibold text-brand" : "text-muted"}`}>
              {i.publish_on === today ? "hoje" : shortDate(i.publish_on, true)}
            </span>
            <span className="min-w-0 flex-1 basis-32 font-medium">{i.title}</span>
            <span className="ml-auto text-xs text-muted">{CONTENT_STATUS[i.status]}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Banco de ideias + pipeline editorial: ideia → … → publicado, com métricas e aprendizados. */
export async function ContentPipeline({ context, title = "Pipeline de conteúdo" }: { context: ContentContext; title?: string }) {
  const items = await loadContent(context);
  const active = keys(CONTENT_STATUS).filter((s) => s !== "publicado");
  // Os 12 mais recentes: a consulta vem em ordem de data para o que ainda será publicado.
  const published = items
    .filter((i) => i.status === "publicado")
    .sort((a, b) => (b.publish_on ?? "").localeCompare(a.publish_on ?? ""))
    .slice(0, 12);
  const inProgress = items.filter((i) => i.status !== "publicado");

  return (
    <>
      <Card title={title}>
        <form action={createContent} className="@container grid grid-cols-1 gap-1">
          <input type="hidden" name="context" value={context} />
          <div className="flex gap-2">
            <input name="title" required className={inputCls} placeholder="Nova ideia de conteúdo" aria-label="Nova ideia de conteúdo" />
            <SubmitButton className={btnCls} pendingText="…">
              Guardar
            </SubmitButton>
          </div>
          <Extras label={context === "agencia" ? "Cliente, pilar, formato e data" : "Pilar, formato, data e parceria"}>
            <div className="grid gap-3 @lg:grid-cols-2">
              {context === "agencia" && (
                <Field label="Cliente">
                  <input name="client" className={inputCls} placeholder="Ex.: Dra. Ana" />
                </Field>
              )}
              <Field label="Pilar">
                <input name="pillar" list={`pillars-${context}`} className={inputCls} />
                <datalist id={`pillars-${context}`}>
                  {PILLARS[context].map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </Field>
              <Field label="Formato">
                <select name="format" className={inputCls} defaultValue="reels">
                  <Options map={CONTENT_FORMAT} empty="—" />
                </select>
              </Field>
              <Field label="Objetivo">
                <input name="objective" className={inputCls} placeholder="Alcance, conexão, venda, autoridade…" />
              </Field>
              <Field label="Publicar em">
                <input type="date" name="publish_on" className={inputCls} />
              </Field>
              <Field label="Marca / parceria (se houver)">
                <input name="partner" className={inputCls} />
              </Field>
            </div>
          </Extras>
        </form>

        <div className="mt-3">
          {inProgress.length === 0 ? (
            <Empty>Nenhum conteúdo em produção. Guarde sua primeira ideia acima.</Empty>
          ) : (
            <Stages>
              {active.map((s) => {
                const list = inProgress.filter((i) => i.status === s);
                return list.length === 0 ? null : (
                  <Stage key={s} name={CONTENT_STATUS[s]} count={list.length}>
                    {list.map((i) => (
                      <ContentRow key={i.id} item={i} context={context} />
                    ))}
                  </Stage>
                );
              })}
            </Stages>
          )}
        </div>
      </Card>

      <Card title="Publicados: métricas e aprendizados">
        {published.length === 0 ? (
          <Empty>Quando um conteúdo for publicado, registre aqui as métricas e o que aprendeu.</Empty>
        ) : (
          <ul className="@container -mt-1 -mb-2 divide-y divide-line">
            {published.map((i) => (
              <ContentRow key={i.id} item={i} context={context} />
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function ContentRow({ item: i, context }: { item: Content; context: ContentContext }) {
  const today = todayISO();
  const last = i.status === "publicado";
  const order = keys(CONTENT_STATUS);
  const next = order[Math.min(order.indexOf(i.status) + 1, order.length - 1)];
  const late = !last && i.publish_on !== null && i.publish_on < today;
  const meta = [
    i.client,
    i.format && CONTENT_FORMAT[i.format as keyof typeof CONTENT_FORMAT],
    i.pillar,
    i.partner && `com ${i.partner}`,
    last && i.views !== null && `${i.views.toLocaleString("pt-BR")} views`,
  ].filter(Boolean);

  return (
    <li className="group/row flex items-start gap-2 py-0.5">
      <details className="min-w-0 flex-1">
        <summary className="flex min-h-10 cursor-pointer list-none flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg py-1.5 transition-colors hover:text-brand">
          <span className="text-item leading-snug font-medium">{i.title}</span>
          {meta.length > 0 && <span className="text-note text-muted">{meta.join(" · ")}</span>}
          {i.publish_on && (
            <Badge tone={late ? "danger" : i.publish_on === today && !last ? "brand" : "muted"}>
              {i.publish_on === today && !last ? "hoje" : shortDate(i.publish_on)}
            </Badge>
          )}
        </summary>
        <form action={updateContent} className="mt-1 mb-2 grid gap-3 rounded-xl bg-bg p-3 @lg:grid-cols-2">
          <input type="hidden" name="id" value={i.id} />
          <Field label="Título" className="@lg:col-span-2">
            <input name="title" defaultValue={i.title} required className={inputCls} />
          </Field>
          {context === "agencia" ? (
            <Field label="Cliente">
              <input name="client" defaultValue={i.client ?? ""} className={inputCls} />
            </Field>
          ) : (
            <input type="hidden" name="client" value={i.client ?? ""} />
          )}
          <Field label="Etapa">
            <select name="status" defaultValue={i.status} className={inputCls}>
              <Options map={CONTENT_STATUS} />
            </select>
          </Field>
          <Field label="Pilar">
            <input name="pillar" defaultValue={i.pillar ?? ""} className={inputCls} />
          </Field>
          <Field label="Formato">
            <select name="format" defaultValue={i.format ?? ""} className={inputCls}>
              <Options map={CONTENT_FORMAT} empty="—" />
            </select>
          </Field>
          <Field label="Objetivo">
            <input name="objective" defaultValue={i.objective ?? ""} className={inputCls} />
          </Field>
          <Field label="Publicar em">
            <input type="date" name="publish_on" defaultValue={i.publish_on ?? ""} className={inputCls} />
          </Field>
          <Field label="Marca / parceria">
            <input name="partner" defaultValue={i.partner ?? ""} className={inputCls} />
          </Field>
          <Field label="Roteiro / briefing" className="@lg:col-span-2">
            <textarea name="script" rows={4} defaultValue={i.script ?? ""} className={inputCls} />
          </Field>
          <Field label="Legenda" className="@lg:col-span-2">
            <textarea name="caption" rows={3} defaultValue={i.caption ?? ""} className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3 @lg:col-span-2 @lg:grid-cols-4">
            <Field label="Views">
              <input type="number" min={0} name="views" defaultValue={i.views ?? ""} className={inputCls} />
            </Field>
            <Field label="Curtidas">
              <input type="number" min={0} name="likes" defaultValue={i.likes ?? ""} className={inputCls} />
            </Field>
            <Field label="Salvos">
              <input type="number" min={0} name="saves" defaultValue={i.saves ?? ""} className={inputCls} />
            </Field>
            <Field label="Envios">
              <input type="number" min={0} name="shares" defaultValue={i.shares ?? ""} className={inputCls} />
            </Field>
          </div>
          <Field label="Aprendizados e próximo teste" className="@lg:col-span-2">
            <textarea name="learnings" rows={2} defaultValue={i.learnings ?? ""} className={inputCls} />
          </Field>
          <div className="@lg:col-span-2">
            <SubmitButton className={btnCls}>Salvar</SubmitButton>
          </div>
        </form>
        <form action={deleteContent} className="mb-1">
          <input type="hidden" name="id" value={i.id} />
          <SubmitButton pendingText="Apagando…" className={textDangerCls}>
            <Trash2 size={15} aria-hidden /> Apagar conteúdo
          </SubmitButton>
        </form>
      </details>
      {!last && (
        <form action={advanceContent} className="group-has-[details[open]]/row:hidden">
          <input type="hidden" name="id" value={i.id} />
          <input type="hidden" name="status" value={i.status} />
          <SubmitButton
            pendingText="…"
            title={`Avançar para ${CONTENT_STATUS[next]}`}
            className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center gap-1 rounded-lg px-2 text-sm font-semibold text-brand transition-colors hover:bg-brand-soft disabled:opacity-55"
          >
            <span className="hidden @lg:inline">Avançar</span> <ChevronRight size={17} aria-hidden />
          </SubmitButton>
        </form>
      )}
    </li>
  );
}

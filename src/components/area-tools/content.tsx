import { ChevronRight, Trash2 } from "lucide-react";
import { advanceContent, createContent, deleteContent, updateContent } from "@/lib/actions/areas";
import { shortDate, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { CONTENT_FORMAT, CONTENT_STATUS, type ContentContext } from "@/lib/options";
import { SubmitButton } from "../submit-button";
import { Badge, btnCls, Card, Empty, Field, iconBtnCls, inputCls, Options } from "../ui";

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

/** Banco de ideias + pipeline editorial: ideia → … → publicado, com métricas e aprendizados. */
export async function ContentPipeline({ context, title = "Pipeline de conteúdo" }: { context: ContentContext; title?: string }) {
  const { supabase } = await getDb();
  const items = ((
    await supabase
      .from("content_items")
      .select("id, title, client, pillar, format, objective, status, publish_on, partner, script, caption, views, likes, saves, shares, learnings")
      .eq("context", context)
      .is("deleted_at", null)
      .order("publish_on", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
  ).data ?? []) as Content[];
  const today = todayISO();
  const statuses = Object.keys(CONTENT_STATUS) as (keyof typeof CONTENT_STATUS)[];
  const active = statuses.filter((s) => s !== "publicado");
  const published = items.filter((i) => i.status === "publicado").slice(0, 12);
  const upcoming = items.filter((i) => i.publish_on && i.publish_on >= today && i.status !== "publicado").slice(0, 7);

  return (
    <div className="grid gap-4">
      <Card title="Nova ideia de conteúdo">
        <form action={createContent} className="grid gap-2 sm:grid-cols-2">
          <input type="hidden" name="context" value={context} />
          <Field label="Ideia / título" className="sm:col-span-2">
            <input name="title" required className={inputCls} placeholder="Ex.: Um dia de plantão comigo" />
          </Field>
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
          <div className="sm:col-span-2">
            <SubmitButton className={btnCls}>Guardar ideia</SubmitButton>
          </div>
        </form>
      </Card>

      {upcoming.length > 0 && (
        <Card title="Calendário editorial (próximos)">
          <ul className="grid gap-1 text-sm">
            {upcoming.map((i) => (
              <li key={i.id} className="flex items-center gap-2">
                <Badge tone={i.publish_on === today ? "brand" : "muted"}>{shortDate(i.publish_on, true)}</Badge>
                <span className="min-w-0 flex-1 truncate">{i.title}</span>
                <span className="text-xs text-muted">{CONTENT_STATUS[i.status]}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title={title}>
        {items.filter((i) => i.status !== "publicado").length === 0 ? (
          <Empty>Nenhum conteúdo em produção. Guarde sua primeira ideia acima.</Empty>
        ) : (
          <div className="grid gap-4">
            {active.map((s) => {
              const list = items.filter((i) => i.status === s);
              if (list.length === 0) return null;
              return (
                <div key={s}>
                  <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
                    {CONTENT_STATUS[s]} ({list.length})
                  </h3>
                  <ul className="grid gap-2">
                    {list.map((i) => (
                      <ContentRow key={i.id} item={i} context={context} />
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card title="Publicados: métricas e aprendizados">
        {published.length === 0 ? (
          <Empty>Quando um conteúdo for publicado, registre aqui as métricas e o que aprendeu.</Empty>
        ) : (
          <ul className="grid gap-2">
            {published.map((i) => (
              <ContentRow key={i.id} item={i} context={context} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function ContentRow({ item: i, context }: { item: Content; context: ContentContext }) {
  const last = i.status === "publicado";
  return (
    <li className="rounded-xl border border-line">
      <div className="flex items-center gap-2 px-3 py-2">
        <details className="group min-w-0 flex-1">
          <summary className="cursor-pointer list-none text-sm">
            <span className="font-medium">{i.title}</span>{" "}
            <span className="inline-flex flex-wrap gap-1 align-middle">
              {i.client && <Badge tone="brand">{i.client}</Badge>}
              {i.format && <Badge>{CONTENT_FORMAT[i.format as keyof typeof CONTENT_FORMAT]}</Badge>}
              {i.pillar && <Badge>{i.pillar}</Badge>}
              {i.publish_on && <Badge tone="brand">{shortDate(i.publish_on)}</Badge>}
              {i.partner && <Badge tone="ok">{i.partner}</Badge>}
              {last && i.views !== null && <Badge>{i.views.toLocaleString("pt-BR")} views</Badge>}
            </span>
          </summary>
          <form action={updateContent} className="mt-2 grid gap-2 rounded-xl bg-surface-2 p-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={i.id} />
            <Field label="Título" className="sm:col-span-2">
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
            <Field label="Roteiro / briefing" className="sm:col-span-2">
              <textarea name="script" rows={4} defaultValue={i.script ?? ""} className={inputCls} />
            </Field>
            <Field label="Legenda" className="sm:col-span-2">
              <textarea name="caption" rows={3} defaultValue={i.caption ?? ""} className={inputCls} />
            </Field>
            <div className="grid grid-cols-4 gap-2 sm:col-span-2">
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
            <Field label="Aprendizados e próximo teste" className="sm:col-span-2">
              <textarea name="learnings" rows={2} defaultValue={i.learnings ?? ""} className={inputCls} />
            </Field>
            <div className="sm:col-span-2">
              <SubmitButton className={btnCls}>Salvar</SubmitButton>
            </div>
          </form>
        </details>
        {!last && (
          <form action={advanceContent}>
            <input type="hidden" name="id" value={i.id} />
            <input type="hidden" name="status" value={i.status} />
            <SubmitButton pendingText="" title="Avançar para a próxima etapa" className={iconBtnCls}>
              <ChevronRight size={16} aria-hidden />
            </SubmitButton>
          </form>
        )}
        <form action={deleteContent}>
          <input type="hidden" name="id" value={i.id} />
          <SubmitButton pendingText="" title="Apagar" className={iconBtnCls}>
            <Trash2 size={14} aria-hidden />
          </SubmitButton>
        </form>
      </div>
    </li>
  );
}

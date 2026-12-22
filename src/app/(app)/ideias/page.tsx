import type { Metadata } from "next";
import Link from "next/link";
import { Archive, ArchiveRestore, ArrowRight, BookOpen, Check, CheckSquare, Clapperboard, Star, Trash2 } from "lucide-react";
import { IdeaRecorder } from "@/components/idea-recorder";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, btnSoftCls, Empty, Field, iconBtnCls, inputCls, Options, Tabs, type Tone } from "@/components/ui";
import { archiveIdea, convertIdea, deleteIdea, starIdea, updateIdea } from "@/lib/actions/ideas";
import { dateOf, shortDate } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { CATEGORY_TO_CONTENT_CONTEXT, IDEA_CATEGORY, IDEA_KIND, type IdeaCategory, type IdeaKind } from "@/lib/ideas/options";

export const metadata: Metadata = { title: "Ideias" };

type Idea = {
  id: string;
  capture_id: string;
  source: "voz" | "texto";
  title: string;
  summary: string | null;
  kind: IdeaKind;
  category: IdeaCategory;
  tags: string[];
  next_step: string | null;
  transcript: string | null;
  starred: boolean;
  converted_table: string | null;
  converted_id: string | null;
  archived_at: string | null;
  created_at: string;
};

const CONVERTED: Record<string, { label: string; href: string }> = {
  tasks: { label: "virou tarefa", href: "/semana" },
  content_items: { label: "foi para o conteúdo", href: "/minha-vida" },
  library_items: { label: "está na biblioteca", href: "/biblioteca" },
};

const KIND_TONE: Record<IdeaKind, Tone> = { ideia: "brand", tarefa: "ok", lembrete: "warn", reflexao: "muted", pergunta: "muted" };

export default async function IdeiasPage({ searchParams }: PageProps<"/ideias">) {
  const sp = await searchParams;
  const filter = typeof sp.ver === "string" ? sp.ver : "todas";
  const search = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const autoStart = sp.gravar === "1";

  const { supabase } = await getDb();
  let query = supabase
    .from("ideas")
    .select("id, capture_id, source, title, summary, kind, category, tags, next_step, transcript, starred, converted_table, converted_id, archived_at, created_at")
    .is("deleted_at", null)
    .order("starred", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);
  if (filter === "arquivadas") query = query.not("archived_at", "is", null);
  else query = query.is("archived_at", null);
  if (filter === "favoritas") query = query.eq("starred", true);
  else if (filter in IDEA_CATEGORY) query = query.eq("category", filter);
  if (search) {
    const term = search.replace(/[%,()]/g, " ");
    query = query.or(`title.ilike.%${term}%,summary.ilike.%${term}%,transcript.ilike.%${term}%`);
  }

  const [list, counts] = await Promise.all([
    query,
    supabase.from("ideas").select("category").is("deleted_at", null).is("archived_at", null),
  ]);
  const missingTable = list.error?.message.includes("ideas") && /does not exist|schema cache/i.test(list.error.message);
  const ideas = (list.data ?? []) as Idea[];
  const byCategory = new Map<string, number>();
  for (const r of (counts.data ?? []) as { category: string }[]) byCategory.set(r.category, (byCategory.get(r.category) ?? 0) + 1);
  const total = (counts.data ?? []).length;

  const href = (ver: string) => (ver === "todas" ? "/ideias" : `/ideias?ver=${ver}`);
  const back = href(filter) + (search ? `${filter === "todas" ? "?" : "&"}q=${encodeURIComponent(search)}` : "");
  const tabs = [
    { value: "todas", label: `Todas${total ? ` (${total})` : ""}`, href: href("todas") },
    { value: "favoritas", label: "Favoritas", href: href("favoritas") },
    ...(Object.keys(IDEA_CATEGORY) as IdeaCategory[])
      .filter((c) => byCategory.has(c))
      .map((c) => ({ value: c, label: `${IDEA_CATEGORY[c]} (${byCategory.get(c)})`, href: href(c) })),
    { value: "arquivadas", label: "Arquivadas", href: href("arquivadas") },
  ];

  return (
    <>
      <PageHeader title="Ideias" subtitle="Fale o que vier na cabeça e encontre tudo organizado depois." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <IdeaRecorder autoStart={autoStart} />

        {missingTable ? (
          <Empty>A tabela de ideias ainda não foi criada no banco. Assim que ela for criada, suas ideias aparecem aqui.</Empty>
        ) : (
          <section>
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <Tabs items={tabs} current={filter} className="max-w-full" />
              <form action="/ideias" className="w-full sm:w-64">
                {filter !== "todas" && <input type="hidden" name="ver" value={filter} />}
                <input name="q" defaultValue={search} placeholder="Buscar nas ideias…" className={inputCls} aria-label="Buscar nas ideias" />
              </form>
            </div>

            {ideas.length === 0 ? (
              <EmptyState title={search ? "Nenhuma ideia com essa busca" : filter === "todas" ? "Nenhuma ideia ainda" : "Nenhuma ideia aqui"}>
                {search
                  ? "Tente outra palavra."
                  : filter === "todas"
                    ? "Toque no microfone e comece a falar. O título e a área ficam por minha conta."
                    : filter === "favoritas"
                      ? "Toque na estrela de uma ideia para ela aparecer aqui."
                      : filter === "arquivadas"
                        ? "As ideias que você arquivar aparecem aqui."
                        : "Quando uma ideia for desta área, ela aparece aqui."}
              </EmptyState>
            ) : (
              <div className="@container">
                <ul className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 xl:gap-5">
                  {ideas.map((i) => (
                    <IdeaCard key={i.id} idea={i} back={back} />
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}

function IdeaCard({ idea: i, back }: { idea: Idea; back: string }) {
  const converted = i.converted_table ? CONVERTED[i.converted_table] : null;
  return (
    <li className="flex flex-col gap-3 rounded-3xl bg-surface p-4 sm:p-5">
      <div className="-my-2 flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          <Badge tone="brand">{IDEA_CATEGORY[i.category] ?? i.category}</Badge>
          {i.kind !== "ideia" && <Badge tone={KIND_TONE[i.kind]}>{IDEA_KIND[i.kind]}</Badge>}
          {converted && <Badge tone="ok"><Check size={12} aria-hidden /> {converted.label}</Badge>}
        </div>
        <form action={starIdea}>
          <input type="hidden" name="id" value={i.id} />
          <input type="hidden" name="back" value={back} />
          {!i.starred && <input type="hidden" name="starred" value="1" />}
          <SubmitButton pendingText="" title={i.starred ? "Tirar dos favoritos" : "Favoritar"} className={`${iconBtnCls} -mr-2.5`}>
            <Star size={18} aria-hidden className={i.starred ? "fill-kite text-kite" : ""} />
          </SubmitButton>
        </form>
      </div>

      <div>
        <h3 className="text-lg leading-snug font-bold tracking-tight text-balance">{i.title}</h3>
        {i.summary && i.summary !== i.title && <p className="mt-1 text-sm text-pretty whitespace-pre-wrap">{i.summary}</p>}
      </div>

      {i.next_step && (
        <p className="flex items-start gap-1.5 text-sm">
          <ArrowRight size={15} aria-hidden className="mt-0.5 shrink-0 text-brand" />
          <span>
            <span className="font-semibold">Próximo passo:</span> {i.next_step}
          </span>
        </p>
      )}

      {i.tags.length > 0 && (
        <p className="-my-1.5 flex flex-wrap gap-x-2.5 text-note text-muted">
          {i.tags.map((t) => (
            <Link key={t} href={`/ideias?q=${encodeURIComponent(t)}`} className="inline-flex min-h-8 items-center hover:text-brand">
              #{t}
            </Link>
          ))}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
        {converted ? (
          <Link href={converted.href} className={btnSoftCls}>
            Abrir <ArrowRight size={13} aria-hidden />
          </Link>
        ) : (
          <form action={convertIdea} className="flex flex-wrap gap-1.5">
            <input type="hidden" name="id" value={i.id} />
            <input type="hidden" name="back" value={back} />
            {i.next_step && <input type="hidden" name="use_step" value="1" />}
            <SubmitButton name="to" value="tasks" pendingText="" className={btnSoftCls}>
              <CheckSquare size={13} aria-hidden /> Virar tarefa
            </SubmitButton>
            {CATEGORY_TO_CONTENT_CONTEXT[i.category] && (
              <SubmitButton name="to" value="content_items" pendingText="" className={btnSoftCls}>
                <Clapperboard size={13} aria-hidden /> Virar conteúdo
              </SubmitButton>
            )}
            <SubmitButton name="to" value="library_items" pendingText="" className={btnSoftCls}>
              <BookOpen size={13} aria-hidden /> Biblioteca
            </SubmitButton>
          </form>
        )}
      </div>

      <div className="relative -mb-2">
        <details className="group text-sm">
          <summary className="mr-20 flex min-h-10 cursor-pointer list-none flex-wrap items-center gap-x-1 text-sm text-muted hover:text-brand">
            {shortDate(dateOf(i.created_at))} · {i.source === "voz" ? "falado" : "escrito"} · <span className="font-semibold text-brand">editar e ver original</span>
          </summary>
          <div className="mt-3 grid gap-3">
            {i.transcript && (
              <blockquote className="rounded-xl bg-bg px-3 py-2 text-sm whitespace-pre-wrap text-muted">
                {i.transcript}
              </blockquote>
            )}
            <form action={updateIdea} className="grid gap-2 sm:grid-cols-2">
              <input type="hidden" name="id" value={i.id} />
              <input type="hidden" name="back" value={back} />
              <Field label="Título" className="sm:col-span-2">
                <input name="title" required defaultValue={i.title} maxLength={200} className={inputCls} />
              </Field>
              <Field label="Resumo" className="sm:col-span-2">
                <textarea name="summary" rows={3} defaultValue={i.summary ?? ""} className={inputCls} />
              </Field>
              <Field label="Área">
                <select name="category" defaultValue={i.category} className={inputCls}>
                  <Options map={IDEA_CATEGORY} />
                </select>
              </Field>
              <Field label="Tipo">
                <select name="kind" defaultValue={i.kind} className={inputCls}>
                  <Options map={IDEA_KIND} />
                </select>
              </Field>
              <Field label="Próximo passo" className="sm:col-span-2">
                <input name="next_step" defaultValue={i.next_step ?? ""} className={inputCls} />
              </Field>
              <Field label="Tags (separadas por vírgula)" className="sm:col-span-2">
                <input name="tags" defaultValue={i.tags.join(", ")} className={inputCls} />
              </Field>
              <div className="sm:col-span-2">
                <SubmitButton className={btnCls}>Salvar</SubmitButton>
              </div>
            </form>
          </div>
        </details>
        <div className="absolute top-0 -right-2.5 flex">
          <form action={archiveIdea}>
            <input type="hidden" name="id" value={i.id} />
            <input type="hidden" name="back" value={back} />
            {i.archived_at && <input type="hidden" name="restore" value="1" />}
            <SubmitButton pendingText="" title={i.archived_at ? "Desarquivar" : "Arquivar"} className={iconBtnCls}>
              {i.archived_at ? <ArchiveRestore size={16} aria-hidden /> : <Archive size={16} aria-hidden />}
            </SubmitButton>
          </form>
          <form action={deleteIdea}>
            <input type="hidden" name="id" value={i.id} />
            <input type="hidden" name="back" value={back} />
            <SubmitButton pendingText="" title="Apagar" className={iconBtnCls}>
              <Trash2 size={16} aria-hidden />
            </SubmitButton>
          </form>
        </div>
      </div>
    </li>
  );
}

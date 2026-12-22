import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge, btnCls, Card, Empty, inputCls } from "@/components/ui";
import { getDb } from "@/lib/db";
import { shortDate } from "@/lib/dates";
import { formatMoney } from "@/lib/form";

export const metadata: Metadata = { title: "Buscar" };

type Hit = { key: string; group: string; title: string; detail?: string | null; href: string };

/** Escapa curingas do ilike e vírgulas/parênteses do filtro "or" do PostgREST. */
function pattern(q: string) {
  return `%${q.replace(/[%_\\]/g, (c) => `\\${c}`).replace(/[,()]/g, " ")}%`;
}

export default async function BuscarPage({ searchParams }: PageProps<"/buscar">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const hits: Hit[] = [];

  if (q.length >= 2) {
    const { supabase } = await getDb();
    const p = pattern(q);
    const [tasks, projects, goals, inbox, library, ideas, contacts, money, content] = await Promise.all([
      supabase.from("tasks").select("id, title, due_date, status, project_id").is("deleted_at", null).or(`title.ilike.${p},description.ilike.${p}`).order("due_date", { ascending: false, nullsFirst: false }).limit(20),
      supabase.from("projects").select("id, title, status").is("deleted_at", null).or(`title.ilike.${p},notes.ilike.${p}`).limit(10),
      supabase.from("goals").select("id, title, status").is("deleted_at", null).ilike("title", p).limit(10),
      supabase.from("inbox_items").select("id, body").is("deleted_at", null).is("processed_at", null).ilike("body", p).limit(10),
      supabase.from("library_items").select("id, title, kind").is("deleted_at", null).or(`title.ilike.${p},body.ilike.${p}`).limit(10),
      supabase.from("ideas").select("id, title, category").is("deleted_at", null).or(`title.ilike.${p},summary.ilike.${p},transcript.ilike.${p}`).limit(10),
      supabase.from("contacts").select("id, name, kind").is("deleted_at", null).or(`name.ilike.${p},notes.ilike.${p}`).limit(10),
      supabase.from("transactions").select("id, description, amount, kind, occurred_on, ledger").is("deleted_at", null).ilike("description", p).order("occurred_on", { ascending: false }).limit(10),
      supabase.from("content_items").select("id, title, publish_on").is("deleted_at", null).ilike("title", p).limit(10),
    ]);
    for (const t of tasks.data ?? [])
      hits.push({ key: `t${t.id}`, group: "Tarefas", title: t.title, detail: [t.status === "concluida" ? "concluída" : null, t.due_date ? shortDate(t.due_date, true) : "sem data"].filter(Boolean).join(" · "), href: t.project_id ? `/projetos/${t.project_id}` : t.due_date ? `/semana?de=${t.due_date}` : "/semana" });
    for (const r of projects.data ?? []) hits.push({ key: `p${r.id}`, group: "Projetos", title: r.title, detail: r.status, href: `/projetos/${r.id}` });
    for (const r of goals.data ?? []) hits.push({ key: `g${r.id}`, group: "Metas", title: r.title, detail: r.status, href: `/metas/${r.id}` });
    for (const r of inbox.data ?? []) hits.push({ key: `i${r.id}`, group: "Inbox", title: r.body.slice(0, 140), href: "/inbox" });
    for (const r of library.data ?? []) hits.push({ key: `l${r.id}`, group: "Biblioteca", title: r.title, detail: r.kind, href: "/biblioteca" });
    for (const r of ideas.data ?? []) hits.push({ key: `d${r.id}`, group: "Ideias", title: r.title, detail: r.category, href: "/ideias" });
    for (const r of contacts.data ?? []) hits.push({ key: `c${r.id}`, group: "Contatos", title: r.name, detail: r.kind, href: "/minha-vida" });
    for (const r of money.data ?? []) hits.push({ key: `m${r.id}`, group: "Finanças", title: r.description ?? "(sem descrição)", detail: `${r.kind === "receita" ? "+" : "−"}${formatMoney(Number(r.amount))} · ${shortDate(r.occurred_on)}`, href: `/financas/lancamentos?livro=${r.ledger}&mes=${r.occurred_on.slice(0, 7)}` });
    for (const r of content.data ?? []) hits.push({ key: `x${r.id}`, group: "Conteúdo", title: r.title, detail: r.publish_on ? shortDate(r.publish_on) : null, href: "/minha-vida" });
  }

  const groups = [...new Set(hits.map((h) => h.group))];

  return (
    <>
      <PageHeader title="Buscar" subtitle="Procura em tarefas, projetos, metas, Inbox, ideias, biblioteca, contatos, conteúdo e lançamentos." />
      <form className="mb-6 flex gap-2" role="search">
        <input name="q" defaultValue={q} autoFocus placeholder="Digite uma palavra…" className={inputCls} aria-label="O que você procura" />
        <button className={btnCls}>
          <Search size={16} aria-hidden /> Buscar
        </button>
      </form>
      {q.length >= 2 && hits.length === 0 && <Empty>Nada encontrado para &ldquo;{q}&rdquo;.</Empty>}
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {groups.map((g) => (
          <Card key={g} title={g} action={<Badge>{hits.filter((h) => h.group === g).length}</Badge>}>
            <ul className="divide-y divide-line">
              {hits
                .filter((h) => h.group === g)
                .map((h) => (
                  <li key={h.key}>
                    <Link href={h.href} className="flex min-h-11 items-center justify-between gap-3 py-2 hover:text-brand">
                      <span className="min-w-0 truncate text-item font-medium">{h.title}</span>
                      {h.detail && <span className="shrink-0 text-note text-muted">{h.detail}</span>}
                    </Link>
                  </li>
                ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}

import type { Metadata } from "next";
import { ExternalLink, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { PickerSelect } from "@/components/pickers";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, Card, Disclosure, Empty, Field, iconBtnCls, inputCls, Options, Tabs } from "@/components/ui";
import { createLibraryItem, deleteLibraryItem, updateLibraryItem } from "@/lib/actions/library";
import { listPickers } from "@/lib/data/common";
import { shortDate } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { LIBRARY_KIND, LIBRARY_STATUS } from "@/lib/options";

export const metadata: Metadata = { title: "Biblioteca" };

type Item = {
  id: string;
  kind: keyof typeof LIBRARY_KIND;
  title: string;
  body: string | null;
  url: string | null;
  status: keyof typeof LIBRARY_STATUS | null;
  due_date: string | null;
  area_id: string | null;
  created_at: string;
};

export default async function BibliotecaPage({ searchParams }: PageProps<"/biblioteca">) {
  const sp = await searchParams;
  const kind = typeof sp.tipo === "string" && sp.tipo in LIBRARY_KIND ? (sp.tipo as keyof typeof LIBRARY_KIND) : null;
  const search = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const { supabase } = await getDb();
  let query = supabase
    .from("library_items")
    .select("id, kind, title, body, url, status, due_date, area_id, created_at")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(100);
  if (kind) query = query.eq("kind", kind);
  if (search) {
    const term = search.replace(/[%,()]/g, " ");
    query = query.or(`title.ilike.%${term}%,body.ilike.%${term}%`);
  }
  const [items, pickers] = await Promise.all([query, listPickers()]);
  const list = (items.data ?? []) as Item[];
  const areaName = new Map(pickers.areas.map((a) => [a.id, a.title]));
  const back = `/biblioteca${kind ? `?tipo=${kind}` : ""}`;

  return (
    <>
      <PageHeader eyebrow="Vida" title="Biblioteca" subtitle="Materiais, referências, protocolos, cursos e aprendizados. Sem dados de pacientes." />
      <div className="grid gap-4">
        <Disclosure summary="Guardar algo" open={list.length === 0 && !search && !kind}>
          <form action={createLibraryItem} className="grid gap-2 sm:grid-cols-2">
            <input type="hidden" name="back" value={back} />
            <Field label="Título" className="sm:col-span-2">
              <input name="title" required className={inputCls} />
            </Field>
            <Field label="Tipo">
              <select name="kind" defaultValue={kind ?? "nota"} className={inputCls}>
                <Options map={LIBRARY_KIND} />
              </select>
            </Field>
            <Field label="Área">
              <PickerSelect name="area_id" options={pickers.areas} />
            </Field>
            <Field label="Link (opcional)" className="sm:col-span-2">
              <input name="url" type="url" placeholder="https://" className={inputCls} />
            </Field>
            <Field label="Status (cursos, livros)">
              <select name="status" defaultValue="" className={inputCls}>
                <Options map={LIBRARY_STATUS} empty="—" />
              </select>
            </Field>
            <Field label="Vencimento / prazo">
              <input type="date" name="due_date" className={inputCls} />
            </Field>
            <Field label="Conteúdo" className="sm:col-span-2">
              <textarea name="body" rows={4} className={inputCls} />
            </Field>
            <div className="sm:col-span-2">
              <SubmitButton className={btnCls}>Guardar</SubmitButton>
            </div>
          </form>
        </Disclosure>

        <form className="flex gap-2" action="/biblioteca">
          {kind && <input type="hidden" name="tipo" value={kind} />}
          <input name="q" defaultValue={search} placeholder="Buscar na biblioteca…" className={inputCls} aria-label="Buscar" />
          <button className={btnCls}>Buscar</button>
        </form>

        <Tabs
          current={kind ?? "todos"}
          items={[
            { value: "todos", label: "Tudo", href: "/biblioteca" },
            ...(Object.keys(LIBRARY_KIND) as (keyof typeof LIBRARY_KIND)[]).map((k) => ({ value: k, label: LIBRARY_KIND[k], href: `/biblioteca?tipo=${k}` })),
          ]}
        />

        <Card title={`${list.length} ${list.length === 1 ? "item" : "itens"}`}>
          {list.length === 0 ? (
            <Empty>{search ? "Nada encontrado." : "Nada guardado aqui ainda."}</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {list.map((i) => (
                <li key={i.id} className="flex items-start gap-2 py-2">
                  <details className="min-w-0 flex-1">
                    <summary className="cursor-pointer list-none text-sm">
                      <span className="font-medium">{i.title}</span>{" "}
                      <Badge tone="brand">{LIBRARY_KIND[i.kind]}</Badge>{" "}
                      {i.status && <Badge>{LIBRARY_STATUS[i.status]}</Badge>}{" "}
                      {i.area_id && <span className="text-xs text-muted">{areaName.get(i.area_id)}</span>}
                    </summary>
                    {i.body && <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{i.body}</p>}
                    <form action={updateLibraryItem} className="mt-2 grid gap-2 rounded-xl bg-surface-2 p-3 sm:grid-cols-2">
                      <input type="hidden" name="id" value={i.id} />
                      <Field label="Título" className="sm:col-span-2">
                        <input name="title" defaultValue={i.title} required className={inputCls} />
                      </Field>
                      <Field label="Tipo">
                        <select name="kind" defaultValue={i.kind} className={inputCls}>
                          <Options map={LIBRARY_KIND} />
                        </select>
                      </Field>
                      <Field label="Área">
                        <PickerSelect name="area_id" options={pickers.areas} defaultValue={i.area_id} />
                      </Field>
                      <Field label="Link">
                        <input name="url" defaultValue={i.url ?? ""} className={inputCls} />
                      </Field>
                      <Field label="Status">
                        <select name="status" defaultValue={i.status ?? ""} className={inputCls}>
                          <Options map={LIBRARY_STATUS} empty="—" />
                        </select>
                      </Field>
                      <Field label="Vencimento / prazo">
                        <input type="date" name="due_date" defaultValue={i.due_date ?? ""} className={inputCls} />
                      </Field>
                      <Field label="Conteúdo" className="sm:col-span-2">
                        <textarea name="body" rows={5} defaultValue={i.body ?? ""} className={inputCls} />
                      </Field>
                      <p className="text-xs text-muted sm:col-span-2">Guardado em {shortDate(i.created_at.slice(0, 10))}</p>
                      <div className="sm:col-span-2">
                        <SubmitButton className={btnCls}>Salvar</SubmitButton>
                      </div>
                    </form>
                  </details>
                  {i.url && (
                    <a href={i.url} target="_blank" rel="noreferrer" className={iconBtnCls} title="Abrir link">
                      <ExternalLink size={14} aria-hidden />
                    </a>
                  )}
                  <form action={deleteLibraryItem}>
                    <input type="hidden" name="id" value={i.id} />
                    <SubmitButton pendingText="" title="Apagar" className={iconBtnCls}>
                      <Trash2 size={14} aria-hidden />
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

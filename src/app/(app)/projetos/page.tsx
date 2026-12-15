import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { PickerSelect } from "@/components/pickers";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, Disclosure, Empty, Field, inputCls, Progress, Tabs } from "@/components/ui";
import { createProject } from "@/lib/actions/projects";
import { listPickers } from "@/lib/data/common";
import { shortDate, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { PROJECT_STATUS } from "@/lib/options";

export const metadata: Metadata = { title: "Projetos" };

type Project = { id: string; title: string; outcome: string | null; status: string; due_date: string | null; area_id: string | null };

export default async function ProjetosPage({ searchParams }: PageProps<"/projetos">) {
  const sp = await searchParams;
  const filter = sp.status === "todos" || sp.status === "concluidos" ? sp.status : "abertos";
  const { supabase } = await getDb();
  let q = supabase.from("projects").select("id, title, outcome, status, due_date, area_id").is("deleted_at", null);
  if (filter === "abertos") q = q.in("status", ["planejado", "ativo", "pausado"]);
  if (filter === "concluidos") q = q.in("status", ["concluido", "cancelado"]);
  const [projects, tasks, pickers] = await Promise.all([
    q.order("due_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }),
    supabase.from("tasks").select("project_id, status").is("deleted_at", null).not("project_id", "is", null),
    listPickers(),
  ]);
  const list = (projects.data ?? []) as Project[];
  const areaName = new Map(pickers.areas.map((a) => [a.id, a.title]));
  const today = todayISO();

  return (
    <>
      <PageHeader eyebrow="Planejar" title="Projetos" subtitle="Iniciativas com resultado definido, tarefas e prazo." />
      <div className="grid gap-4">
        <Disclosure summary="Novo projeto" open={list.length === 0 && filter === "abertos"}>
          <form action={createProject} className="grid gap-2 sm:grid-cols-2">
            <Field label="Nome do projeto" className="sm:col-span-2">
              <input name="title" required className={inputCls} placeholder="Ex.: Encontro Glow de março" />
            </Field>
            <Field label="Resultado esperado" className="sm:col-span-2">
              <input name="outcome" className={inputCls} placeholder="Como vou saber que terminou?" />
            </Field>
            <Field label="Área">
              <PickerSelect name="area_id" options={pickers.areas} />
            </Field>
            <Field label="Meta ligada">
              <PickerSelect name="goal_id" options={pickers.goals} />
            </Field>
            <Field label="Prazo">
              <input type="date" name="due_date" className={inputCls} />
            </Field>
            <Field label="Status">
              <select name="status" defaultValue="ativo" className={inputCls}>
                <option value="planejado">Planejado</option>
                <option value="ativo">Ativo</option>
              </select>
            </Field>
            <div className="sm:col-span-2">
              <SubmitButton className={btnCls}>Criar projeto</SubmitButton>
            </div>
          </form>
        </Disclosure>

        <Tabs
          current={filter}
          items={[
            { value: "abertos", label: "Abertos", href: "/projetos" },
            { value: "concluidos", label: "Concluídos", href: "/projetos?status=concluidos" },
            { value: "todos", label: "Todos", href: "/projetos?status=todos" },
          ]}
        />

        {list.length === 0 ? (
          <Empty>Nenhum projeto aqui.</Empty>
        ) : (
          <ul className="grid gap-3">
            {list.map((p) => {
              const ts = (tasks.data ?? []).filter((t) => t.project_id === p.id);
              const done = ts.filter((t) => t.status === "concluida").length;
              const pct = p.status === "concluido" ? 100 : ts.length ? (done / ts.length) * 100 : 0;
              return (
                <li key={p.id}>
                  <Link href={`/projetos/${p.id}`} className="block rounded-3xl border border-line bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand/40">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <p className="min-w-0 flex-1 font-medium">{p.title}</p>
                      {p.due_date && (
                        <Badge tone={p.due_date < today && p.status === "ativo" ? "danger" : "muted"}>{shortDate(p.due_date)}</Badge>
                      )}
                      <Badge tone={p.status === "ativo" ? "brand" : "muted"}>{PROJECT_STATUS[p.status as keyof typeof PROJECT_STATUS]}</Badge>
                    </div>
                    {p.outcome && <p className="mb-2 text-sm text-muted">{p.outcome}</p>}
                    <Progress value={pct} />
                    <p className="mt-1 text-xs text-muted">
                      {done}/{ts.length} tarefas{p.area_id && areaName.get(p.area_id) ? ` · ${areaName.get(p.area_id)}` : ""}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

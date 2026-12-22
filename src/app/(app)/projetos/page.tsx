import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PickerSelect } from "@/components/pickers";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, Disclosure, Field, inputCls, Progress, Tabs } from "@/components/ui";
import { createProject } from "@/lib/actions/projects";
import { listPickers } from "@/lib/data/common";
import { deadline, todayISO } from "@/lib/dates";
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
      <PageHeader title="Projetos" subtitle="Iniciativas com resultado definido, tarefas e prazo." />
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
          className=""
          current={filter}
          items={[
            { value: "abertos", label: "Abertos", href: "/projetos" },
            { value: "concluidos", label: "Concluídos", href: "/projetos?status=concluidos" },
            { value: "todos", label: "Todos", href: "/projetos?status=todos" },
          ]}
        />

        {list.length === 0 ? (
          <EmptyState title={filter === "concluidos" ? "Nenhum projeto concluído ainda" : filter === "abertos" ? "Nenhum projeto aberto" : "Nenhum projeto ainda"}>
            {filter !== "concluidos" && "Um projeto tem resultado definido, tarefas e prazo. Crie o seu aqui em cima."}
          </EmptyState>
        ) : (
          <div className="@container">
            <ul className="grid gap-px overflow-hidden rounded-3xl bg-line">
              {list.map((p) => {
                const ts = (tasks.data ?? []).filter((t) => t.project_id === p.id);
                const done = ts.filter((t) => t.status === "concluida").length;
                const pct = p.status === "concluido" ? 100 : ts.length ? (done / ts.length) * 100 : 0;
                const late = p.due_date !== null && p.due_date < today && p.status === "ativo";
                const area = p.area_id ? areaName.get(p.area_id) : undefined;
                return (
                  <li key={p.id} className="bg-surface">
                    <Link
                      href={`/projetos/${p.id}`}
                      className="group grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2.5 p-4 transition-colors -outline-offset-2 hover:bg-brand-soft/60 sm:px-5 @3xl:grid-cols-[minmax(0,1fr)_10rem_13rem_5.5rem] @3xl:items-center @3xl:gap-x-6"
                    >
                      <div className="min-w-0">
                        <p className="leading-snug font-semibold group-hover:text-brand">{p.title}</p>
                        {p.outcome && <p className="mt-0.5 text-sm text-pretty text-muted">{p.outcome}</p>}
                      </div>
                      <p className="@3xl:order-last @3xl:text-right">
                        <Badge tone={p.status === "ativo" ? "brand" : "muted"}>{PROJECT_STATUS[p.status as keyof typeof PROJECT_STATUS]}</Badge>
                      </p>
                      <p className="col-span-2 flex flex-wrap gap-x-3 text-note text-muted empty:hidden @3xl:col-span-1 @3xl:block @3xl:empty:block">
                        {area && <span className="@3xl:block">{area}</span>}
                        {p.due_date && (
                          <span className={`@3xl:block ${late ? "font-semibold text-danger" : ""}`}>
                            {late ? "venceu em" : "até"} {deadline(p.due_date)}
                          </span>
                        )}
                      </p>
                      <div className="col-span-2 @3xl:col-span-1">
                        <Progress value={pct} />
                        <p className="mt-1 text-note text-muted">
                          {ts.length === 0 ? "Sem tarefas ainda" : `${done} de ${ts.length} ${ts.length === 1 ? "tarefa feita" : "tarefas feitas"}`}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </>
  );
}

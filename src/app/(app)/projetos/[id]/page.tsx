import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PickerSelect } from "@/components/pickers";
import { SubmitButton } from "@/components/submit-button";
import { QuickTaskForm, TaskList } from "@/components/tasks";
import { btnCls, btnGhostCls, Card, Disclosure, Field, inputCls, Options, Progress } from "@/components/ui";
import { deleteProject, setProjectStatus, updateProject } from "@/lib/actions/projects";
import { listPickers, TASK_COLS, type Task } from "@/lib/data/common";
import { getDb } from "@/lib/db";
import { PROJECT_STATUS } from "@/lib/options";

export const metadata: Metadata = { title: "Projeto" };

export default async function ProjetoPage({ params }: PageProps<"/projetos/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await getDb();
  const { data: p } = await supabase
    .from("projects")
    .select("id, title, outcome, status, due_date, notes, area_id, goal_id")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!p) notFound();
  const [tasks, pickers] = await Promise.all([
    supabase.from("tasks").select(TASK_COLS).eq("project_id", id).is("deleted_at", null).neq("status", "arquivada").order("status").order("due_date", { nullsFirst: false }).order("position"),
    listPickers(),
  ]);
  const all = (tasks.data ?? []) as Task[];
  const open = all.filter((t) => t.status !== "concluida");
  const done = all.filter((t) => t.status === "concluida");
  const pct = p.status === "concluido" ? 100 : all.length ? (done.length / all.length) * 100 : 0;
  const back = `/projetos/${id}`;

  return (
    <>
      <Link href="/projetos" className="mb-2 inline-block text-sm text-muted hover:text-fg">
        ← Projetos
      </Link>
      <PageHeader eyebrow="Projeto" title={p.title} subtitle={p.outcome ?? undefined} />
      <div className="grid gap-4">
        <Card>
          <Progress value={pct} />
          <div className="mt-3 flex flex-wrap gap-2">
            {(["ativo", "pausado", "concluido"] as const)
              .filter((s) => s !== p.status)
              .map((s) => (
                <form key={s} action={setProjectStatus}>
                  <input type="hidden" name="id" value={id} />
                  <input type="hidden" name="status" value={s} />
                  <SubmitButton className={btnGhostCls} pendingText="…">
                    {s === "ativo" ? "Reativar" : s === "pausado" ? "Pausar" : "Concluir projeto"}
                  </SubmitButton>
                </form>
              ))}
          </div>
        </Card>

        <Card title={`Tarefas e etapas (${open.length} abertas)`}>
          <QuickTaskForm placeholder="Próxima ação do projeto…" defaults={{ project_id: id, area_id: p.area_id ?? undefined }} />
          <div className="mt-2">
            <TaskList tasks={open} pickers={pickers} empty="Sem tarefas abertas. Qual é o próximo passo?" />
          </div>
          {done.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm text-muted">Concluídas ({done.length})</summary>
              <TaskList tasks={done} />
            </details>
          )}
        </Card>

        <Disclosure summary="Detalhes, notas e links do projeto" open={!p.notes}>
          <form action={updateProject} className="grid gap-2 sm:grid-cols-2">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="back" value={back} />
            <Field label="Nome" className="sm:col-span-2">
              <input name="title" defaultValue={p.title} required className={inputCls} />
            </Field>
            <Field label="Resultado esperado" className="sm:col-span-2">
              <input name="outcome" defaultValue={p.outcome ?? ""} className={inputCls} />
            </Field>
            <Field label="Área">
              <PickerSelect name="area_id" options={pickers.areas} defaultValue={p.area_id} />
            </Field>
            <Field label="Meta ligada">
              <PickerSelect name="goal_id" options={pickers.goals} defaultValue={p.goal_id} />
            </Field>
            <Field label="Prazo">
              <input type="date" name="due_date" defaultValue={p.due_date ?? ""} className={inputCls} />
            </Field>
            <Field label="Status">
              <select name="status" defaultValue={p.status} className={inputCls}>
                <Options map={PROJECT_STATUS} />
              </select>
            </Field>
            <Field label="Notas, marcos e links (Canva, Drive…)" className="sm:col-span-2">
              <textarea name="notes" rows={6} defaultValue={p.notes ?? ""} className={inputCls} />
            </Field>
            <div className="sm:col-span-2">
              <SubmitButton className={btnCls}>Salvar projeto</SubmitButton>
            </div>
          </form>
          {p.notes && <p className="mt-3 whitespace-pre-wrap text-sm text-muted">{p.notes}</p>}
        </Disclosure>

        <form action={deleteProject}>
          <input type="hidden" name="id" value={id} />
          <SubmitButton className="text-sm text-danger hover:underline" pendingText="Apagando…">
            Apagar projeto (vai para a lixeira)
          </SubmitButton>
        </form>
      </div>
    </>
  );
}

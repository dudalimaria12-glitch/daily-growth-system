import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { PickerSelect } from "@/components/pickers";
import { SubmitButton } from "@/components/submit-button";
import { QuickTaskForm, TaskList } from "@/components/tasks";
import { BackLink, btnCls, btnSoftCls, Card, Disclosure, Field, inputCls, linkCls, Options, Progress, textDangerCls } from "@/components/ui";
import { deleteProject, setProjectStatus, updateProject } from "@/lib/actions/projects";
import { listPickers, TASK_COLS, type Task } from "@/lib/data/common";
import { deadline, todayISO } from "@/lib/dates";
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
  const area = pickers.areas.find((a) => a.id === p.area_id);
  const goal = pickers.goals.find((g) => g.id === p.goal_id);
  const late = p.due_date !== null && p.due_date < todayISO() && p.status === "ativo";

  return (
    <>
      <BackLink href="/projetos">Projetos</BackLink>
      <PageHeader title={p.title} subtitle={p.outcome ?? undefined} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] xl:grid-rows-[auto_1fr] xl:items-start xl:gap-5">
        <Card title="Andamento" className="xl:col-start-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <p className="font-display text-4xl leading-none font-extrabold tracking-tight">{Math.round(pct)}%</p>
            <p className="text-sm text-muted">
              {all.length === 0 ? "Sem tarefas ainda" : `${done.length} de ${all.length} ${all.length === 1 ? "tarefa feita" : "tarefas feitas"}`}
            </p>
          </div>
          <div className="mt-3">
            <Progress value={pct} label={false} />
          </div>
          <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">Status</dt>
            <dd className="text-right font-medium">{PROJECT_STATUS[p.status as keyof typeof PROJECT_STATUS]}</dd>
            {p.due_date && (
              <>
                <dt className="text-muted">Prazo</dt>
                <dd className={`text-right font-medium ${late ? "text-danger" : ""}`}>
                  {late ? "venceu em " : ""}
                  {deadline(p.due_date)}
                </dd>
              </>
            )}
            {area && (
              <>
                <dt className="text-muted">Área</dt>
                <dd className="text-right">
                  <Link href={`/minha-vida/${area.id}`} className={linkCls}>
                    {area.name}
                  </Link>
                </dd>
              </>
            )}
            {goal && (
              <>
                <dt className="text-muted">Meta</dt>
                <dd className="text-right">
                  <Link href={`/metas/${goal.id}`} className={linkCls}>
                    {goal.title}
                  </Link>
                </dd>
              </>
            )}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {(["concluido", "ativo", "pausado"] as const)
              .filter((s) => s !== p.status)
              .map((s) => (
                <form key={s} action={setProjectStatus} className="grow">
                  <input type="hidden" name="id" value={id} />
                  <input type="hidden" name="status" value={s} />
                  <SubmitButton className={`${s === "concluido" ? btnCls : btnSoftCls} w-full`} pendingText="…">
                    {s === "ativo" ? (p.status === "planejado" ? "Começar" : "Reativar") : s === "pausado" ? "Pausar" : "Concluir projeto"}
                  </SubmitButton>
                </form>
              ))}
          </div>
        </Card>

        <div className="grid min-w-0 gap-4 xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:gap-5">
          <Card title={open.length ? `Tarefas e etapas (${open.length})` : "Tarefas e etapas"}>
            <QuickTaskForm placeholder="Próxima ação do projeto…" defaults={{ project_id: id, area_id: p.area_id ?? undefined }} />
            <div className="mt-2">
              <TaskList tasks={open} pickers={pickers} empty="Sem tarefas abertas. Qual é o próximo passo?" />
            </div>
          </Card>
          {done.length > 0 && (
            <Disclosure reveal summary={`Concluídas (${done.length})`}>
              <TaskList tasks={done} />
            </Disclosure>
          )}
        </div>

        <div className="grid min-w-0 gap-4 xl:col-start-2 xl:gap-5">
          {p.notes && (
            <Card title="Notas, marcos e links">
              <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">{p.notes}</p>
            </Card>
          )}

          <Disclosure reveal summary={p.notes ? "Editar projeto e notas" : "Editar projeto e escrever notas"}>
            <form action={updateProject} className="@container">
              <div className="grid gap-3 @lg:grid-cols-2">
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="back" value={back} />
                <Field label="Nome" className="@lg:col-span-2">
                  <input name="title" defaultValue={p.title} required className={inputCls} />
                </Field>
                <Field label="Resultado esperado" className="@lg:col-span-2">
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
                <Field label="Notas, marcos e links (Canva, Drive…)" className="@lg:col-span-2">
                  <textarea name="notes" rows={6} defaultValue={p.notes ?? ""} className={inputCls} />
                </Field>
                <div className="@lg:col-span-2">
                  <SubmitButton className={btnCls}>Salvar projeto</SubmitButton>
                </div>
              </div>
            </form>
          </Disclosure>

          <form action={deleteProject} className="px-1">
            <input type="hidden" name="id" value={id} />
            <SubmitButton className={textDangerCls} pendingText="Apagando…">
              <Trash2 size={15} aria-hidden /> Apagar projeto (vai para a lixeira)
            </SubmitButton>
          </form>
        </div>
      </div>
    </>
  );
}

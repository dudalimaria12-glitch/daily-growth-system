import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PickerSelect } from "@/components/pickers";
import { SubmitButton } from "@/components/submit-button";
import { QuickTaskForm, TaskList } from "@/components/tasks";
import { Badge, btnCls, btnGhostCls, Card, Disclosure, Empty, Field, inputCls, Options, Progress } from "@/components/ui";
import { deleteGoal, setGoalProgress, updateGoal } from "@/lib/actions/projects";
import { listPickers, TASK_COLS, type Task } from "@/lib/data/common";
import { getDb } from "@/lib/db";
import { GOAL_HORIZON, GOAL_STATUS, PROJECT_STATUS } from "@/lib/options";

export const metadata: Metadata = { title: "Meta" };

export default async function MetaPage({ params }: PageProps<"/metas/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await getDb();
  const { data: g } = await supabase.from("goals").select("*").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!g) notFound();
  const [projects, tasks, children, pickers] = await Promise.all([
    supabase.from("projects").select("id, title, status").eq("goal_id", id).is("deleted_at", null),
    supabase.from("tasks").select(TASK_COLS).eq("goal_id", id).is("deleted_at", null).not("status", "in", "(concluida,arquivada)").order("due_date", { nullsFirst: false }),
    supabase.from("goals").select("id, title, progress, horizon").eq("parent_goal_id", id).is("deleted_at", null),
    listPickers(),
  ]);
  const back = `/metas/${id}`;
  const fields: [string, string][] = [
    ["Por que importa", g.why_it_matters],
    ["Como vou saber", g.success_measure],
    ["Obstáculos", g.obstacles],
    ["Recompensa", g.reward],
    ["Próxima ação", g.next_step],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <>
      <Link href="/metas" className="mb-2 inline-block text-sm text-muted hover:text-fg">
        ← Metas
      </Link>
      <PageHeader eyebrow="Meta" title={g.title} subtitle={`${GOAL_HORIZON[g.horizon as keyof typeof GOAL_HORIZON]} · ${GOAL_STATUS[g.status as keyof typeof GOAL_STATUS]}`} />
      <div className="grid gap-4">
        <Card title="Progresso">
          <Progress value={g.progress} />
          <div className="mt-3 flex flex-wrap gap-2">
            {[0, 25, 50, 75, 100].map((v) => (
              <form key={v} action={setGoalProgress}>
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="progress" value={v} />
                <SubmitButton className={`${btnGhostCls} ${g.progress === v ? "border-brand text-brand" : ""}`} pendingText="…">
                  {v}%
                </SubmitButton>
              </form>
            ))}
          </div>
          {fields.length > 0 && (
            <dl className="mt-4 grid gap-2 text-sm">
              {fields.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs font-medium text-muted">{k}</dt>
                  <dd className="whitespace-pre-wrap">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>

        <Card title="Ações ligadas a esta meta">
          <QuickTaskForm placeholder="Nova ação para esta meta…" defaults={{ goal_id: id, area_id: g.area_id ?? undefined }} />
          <div className="mt-2">
            <TaskList tasks={(tasks.data ?? []) as Task[]} pickers={pickers} empty="Nenhuma ação aberta." />
          </div>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card title="Projetos ligados">
            {(projects.data ?? []).length === 0 ? (
              <Empty>Ligue um projeto a esta meta na tela do projeto.</Empty>
            ) : (
              <ul className="grid gap-1 text-sm">
                {(projects.data ?? []).map((p) => (
                  <li key={p.id}>
                    <Link href={`/projetos/${p.id}`} className="flex justify-between hover:text-brand">
                      {p.title} <Badge>{PROJECT_STATUS[p.status as keyof typeof PROJECT_STATUS]}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Desdobramentos">
            {(children.data ?? []).length === 0 ? (
              <Empty>Crie metas trimestrais/mensais apontando para esta.</Empty>
            ) : (
              <ul className="grid gap-2 text-sm">
                {(children.data ?? []).map((c) => (
                  <li key={c.id}>
                    <Link href={`/metas/${c.id}`} className="block hover:text-brand">
                      {c.title}
                      <Progress value={c.progress} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Disclosure summary="Editar meta">
          <form action={updateGoal} className="grid gap-2 sm:grid-cols-2">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="back" value={back} />
            <Field label="Meta" className="sm:col-span-2">
              <input name="title" defaultValue={g.title} required className={inputCls} />
            </Field>
            <Field label="Horizonte">
              <select name="horizon" defaultValue={g.horizon} className={inputCls}>
                <Options map={GOAL_HORIZON} />
              </select>
            </Field>
            <Field label="Status">
              <select name="status" defaultValue={g.status} className={inputCls}>
                <Options map={GOAL_STATUS} />
              </select>
            </Field>
            <Field label="Área">
              <PickerSelect name="area_id" options={pickers.areas} defaultValue={g.area_id} />
            </Field>
            <Field label="Faz parte da meta">
              <PickerSelect name="parent_goal_id" options={pickers.goals.filter((o) => o.id !== id)} defaultValue={g.parent_goal_id} />
            </Field>
            <Field label="Prazo">
              <input type="date" name="due_date" defaultValue={g.due_date ?? ""} className={inputCls} />
            </Field>
            <Field label="Progresso (%)">
              <input type="number" min={0} max={100} name="progress" defaultValue={g.progress} className={inputCls} />
            </Field>
            <Field label="Por que importa" className="sm:col-span-2">
              <textarea name="why_it_matters" rows={2} defaultValue={g.why_it_matters ?? ""} className={inputCls} />
            </Field>
            <Field label="Como vou saber que consegui" className="sm:col-span-2">
              <input name="success_measure" defaultValue={g.success_measure ?? ""} className={inputCls} />
            </Field>
            <Field label="Obstáculos">
              <textarea name="obstacles" rows={2} defaultValue={g.obstacles ?? ""} className={inputCls} />
            </Field>
            <Field label="Recompensa">
              <textarea name="reward" rows={2} defaultValue={g.reward ?? ""} className={inputCls} />
            </Field>
            <Field label="Próxima ação" className="sm:col-span-2">
              <input name="next_step" defaultValue={g.next_step ?? ""} className={inputCls} />
            </Field>
            <div className="sm:col-span-2">
              <SubmitButton className={btnCls}>Salvar meta</SubmitButton>
            </div>
          </form>
        </Disclosure>

        <form action={deleteGoal}>
          <input type="hidden" name="id" value={id} />
          <SubmitButton className="text-sm text-danger hover:underline" pendingText="Apagando…">
            Apagar meta (vai para a lixeira)
          </SubmitButton>
        </form>
      </div>
    </>
  );
}

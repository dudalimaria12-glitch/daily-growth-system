import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { PickerSelect } from "@/components/pickers";
import { SubmitButton } from "@/components/submit-button";
import { QuickTaskForm, TaskList } from "@/components/tasks";
import { BackLink, Badge, btnCls, Card, Disclosure, Empty, Field, inputCls, linkCls, Options, Progress, textDangerCls } from "@/components/ui";
import { deleteGoal, setGoalProgress, updateGoal } from "@/lib/actions/projects";
import { listPickers, TASK_COLS, type Task } from "@/lib/data/common";
import { deadline, todayISO } from "@/lib/dates";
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
    ["Como vou saber", g.success_measure],
    ["Obstáculos", g.obstacles],
    ["Recompensa", g.reward],
    ["Próxima ação", g.next_step],
  ].filter(([, v]) => v) as [string, string][];

  const area = pickers.areas.find((a) => a.id === g.area_id);
  const parent = pickers.goals.find((o) => o.id === g.parent_goal_id);
  const late = g.due_date !== null && g.due_date < todayISO() && g.status === "ativa";

  return (
    <>
      <BackLink href="/metas">Metas</BackLink>
      <PageHeader title={g.title} subtitle={g.why_it_matters ?? undefined} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] xl:grid-rows-[auto_1fr] xl:items-start xl:gap-5">
        <Card title="Progresso" className="xl:col-start-2">
          <p className="font-display text-4xl leading-none font-extrabold tracking-tight">{g.progress}%</p>
          <div className="mt-3">
            <Progress value={g.progress} label={false} />
          </div>
          <p id="atualizar" className="mt-4 mb-1.5 text-note font-medium text-muted">
            Atualizar para
          </p>
          <div role="group" aria-labelledby="atualizar" className="grid grid-cols-[repeat(auto-fit,minmax(2.75rem,1fr))] gap-1 rounded-xl bg-surface-2 p-1">
            {[0, 25, 50, 75, 100].map((v) => (
              <form key={v} action={setGoalProgress}>
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="progress" value={v} />
                <SubmitButton
                  className={`min-h-10 w-full cursor-pointer rounded-lg text-sm transition-colors disabled:opacity-55 ${g.progress === v ? "bg-surface font-bold text-brand" : "font-medium text-muted hover:bg-surface/60 hover:text-fg"}`}
                  pendingText="…"
                >
                  {v}%
                </SubmitButton>
              </form>
            ))}
          </div>
          <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm break-words">
            <dt className="text-muted">Horizonte</dt>
            <dd className="text-right font-medium">{GOAL_HORIZON[g.horizon as keyof typeof GOAL_HORIZON]}</dd>
            <dt className="text-muted">Status</dt>
            <dd className="text-right font-medium">{GOAL_STATUS[g.status as keyof typeof GOAL_STATUS]}</dd>
            {g.due_date && (
              <>
                <dt className="text-muted">Prazo</dt>
                <dd className={`text-right font-medium ${late ? "text-danger" : ""}`}>
                  {late ? "venceu em " : ""}
                  {deadline(g.due_date)}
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
            {parent && (
              <>
                <dt className="text-muted">Faz parte de</dt>
                <dd className="text-right">
                  <Link href={`/metas/${parent.id}`} className={linkCls}>
                    {parent.title}
                  </Link>
                </dd>
              </>
            )}
          </dl>
        </Card>

        <div className="grid min-w-0 gap-4 xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:gap-5">
          {fields.length > 0 && (
            <Card title="Plano da meta">
              <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                {fields.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-note text-muted">{k}</dt>
                    <dd className="mt-0.5 text-item leading-snug font-medium text-pretty whitespace-pre-wrap">{v}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}

          <Card title="Ações ligadas a esta meta">
            <QuickTaskForm placeholder="Nova ação para esta meta…" defaults={{ goal_id: id, area_id: g.area_id ?? undefined }} />
            <div className="mt-2">
              <TaskList tasks={(tasks.data ?? []) as Task[]} pickers={pickers} empty="Nenhuma ação aberta." />
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 xl:gap-5">
            <Card title="Projetos ligados">
              {(projects.data ?? []).length === 0 ? (
                <Empty>Ligue um projeto a esta meta na tela do projeto.</Empty>
              ) : (
                <ul className="-my-1 divide-y divide-line text-sm">
                  {(projects.data ?? []).map((p) => (
                    <li key={p.id}>
                      <Link href={`/projetos/${p.id}`} className="flex min-h-11 items-center justify-between gap-2 py-1.5 font-medium transition-colors hover:text-brand">
                        {p.title} <Badge>{PROJECT_STATUS[p.status as keyof typeof PROJECT_STATUS]}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Desdobramentos">
              {(children.data ?? []).length === 0 ? (
                <Empty>Crie metas trimestrais ou mensais apontando para esta.</Empty>
              ) : (
                <ul className="-my-1 divide-y divide-line text-sm">
                  {(children.data ?? []).map((c) => (
                    <li key={c.id}>
                      <Link href={`/metas/${c.id}`} className="grid gap-1.5 py-2.5 font-medium transition-colors hover:text-brand">
                        {c.title}
                        <Progress value={c.progress} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>

        <div className="grid min-w-0 gap-4 xl:col-start-2 xl:gap-5">
          <Disclosure reveal summary="Editar meta">
            <form action={updateGoal} className="@container">
              <div className="grid gap-3 @lg:grid-cols-2">
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="back" value={back} />
                <Field label="Meta" className="@lg:col-span-2">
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
                <Field label="Por que importa" className="@lg:col-span-2">
                  <textarea name="why_it_matters" rows={2} defaultValue={g.why_it_matters ?? ""} className={inputCls} />
                </Field>
                <Field label="Como vou saber que consegui" className="@lg:col-span-2">
                  <input name="success_measure" defaultValue={g.success_measure ?? ""} className={inputCls} />
                </Field>
                <Field label="Obstáculos">
                  <textarea name="obstacles" rows={2} defaultValue={g.obstacles ?? ""} className={inputCls} />
                </Field>
                <Field label="Recompensa">
                  <textarea name="reward" rows={2} defaultValue={g.reward ?? ""} className={inputCls} />
                </Field>
                <Field label="Próxima ação" className="@lg:col-span-2">
                  <input name="next_step" defaultValue={g.next_step ?? ""} className={inputCls} />
                </Field>
                <div className="@lg:col-span-2">
                  <SubmitButton className={btnCls}>Salvar meta</SubmitButton>
                </div>
              </div>
            </form>
          </Disclosure>

          <form action={deleteGoal} className="px-1">
            <input type="hidden" name="id" value={id} />
            <SubmitButton className={textDangerCls} pendingText="Apagando…">
              <Trash2 size={15} aria-hidden /> Apagar meta (vai para a lixeira)
            </SubmitButton>
          </form>
        </div>
      </div>
    </>
  );
}

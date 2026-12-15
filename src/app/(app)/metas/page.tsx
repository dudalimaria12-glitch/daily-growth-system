import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { PickerSelect } from "@/components/pickers";
import { SubmitButton } from "@/components/submit-button";
import { Badge, btnCls, Card, Disclosure, Empty, Field, inputCls, Options, Progress } from "@/components/ui";
import { createGoal } from "@/lib/actions/projects";
import { listPickers } from "@/lib/data/common";
import { shortDate } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { GOAL_HORIZON, GOAL_STATUS } from "@/lib/options";

export const metadata: Metadata = { title: "Metas" };

type Goal = {
  id: string;
  title: string;
  horizon: keyof typeof GOAL_HORIZON;
  status: keyof typeof GOAL_STATUS;
  progress: number;
  due_date: string | null;
  next_step: string | null;
  area_id: string | null;
  parent_goal_id: string | null;
};

export default async function MetasPage() {
  const { supabase } = await getDb();
  const [goals, pickers] = await Promise.all([
    supabase
      .from("goals")
      .select("id, title, horizon, status, progress, due_date, next_step, area_id, parent_goal_id")
      .is("deleted_at", null)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at"),
    listPickers(),
  ]);
  const all = (goals.data ?? []) as Goal[];
  const open = all.filter((g) => g.status === "ativa" || g.status === "ideia" || g.status === "pausada");
  const closed = all.filter((g) => !open.includes(g));
  const areaName = new Map(pickers.areas.map((a) => [a.id, a.title]));

  return (
    <>
      <PageHeader eyebrow="Planejar" title="Metas" subtitle="Objetivos anuais, trimestrais e mensais, com progresso e próxima ação." />
      <div className="grid gap-4">
        <Disclosure summary="Nova meta" open={all.length === 0}>
          <form action={createGoal} className="grid gap-2 sm:grid-cols-2">
            <Field label="Meta" className="sm:col-span-2">
              <input name="title" required className={inputCls} placeholder="Ex.: Ser aprovada na residência" />
            </Field>
            <Field label="Horizonte">
              <select name="horizon" defaultValue="ano" className={inputCls}>
                <Options map={GOAL_HORIZON} />
              </select>
            </Field>
            <Field label="Área">
              <PickerSelect name="area_id" options={pickers.areas} />
            </Field>
            <Field label="Faz parte da meta (desdobramento)">
              <PickerSelect name="parent_goal_id" options={pickers.goals} />
            </Field>
            <Field label="Prazo">
              <input type="date" name="due_date" className={inputCls} />
            </Field>
            <Field label="Por que importa" className="sm:col-span-2">
              <textarea name="why_it_matters" rows={2} className={inputCls} />
            </Field>
            <Field label="Como vou saber que consegui">
              <input name="success_measure" className={inputCls} />
            </Field>
            <Field label="Próxima ação">
              <input name="next_step" className={inputCls} />
            </Field>
            <div className="sm:col-span-2">
              <SubmitButton className={btnCls}>Criar meta</SubmitButton>
            </div>
          </form>
        </Disclosure>

        {(Object.keys(GOAL_HORIZON) as (keyof typeof GOAL_HORIZON)[]).map((h) => {
          const list = open.filter((g) => g.horizon === h);
          return (
            <Card key={h} title={`Metas ${GOAL_HORIZON[h].toLowerCase()}s (${list.length})`}>
              {list.length === 0 ? (
                <Empty>Nenhuma meta {GOAL_HORIZON[h].toLowerCase()}.</Empty>
              ) : (
                <ul className="grid gap-3">
                  {list.map((g) => (
                    <li key={g.id}>
                      <Link href={`/metas/${g.id}`} className="block rounded-xl p-2 transition hover:bg-surface-2">
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <p className="min-w-0 flex-1 text-sm font-medium">{g.title}</p>
                          {g.status !== "ativa" && <Badge>{GOAL_STATUS[g.status]}</Badge>}
                          {g.due_date && <Badge>{shortDate(g.due_date)}</Badge>}
                        </div>
                        <Progress value={g.progress} />
                        <p className="mt-1 text-xs text-muted">
                          {g.area_id && areaName.get(g.area_id)}
                          {g.next_step ? ` · Próxima ação: ${g.next_step}` : ""}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}

        {closed.length > 0 && (
          <Disclosure summary={`Concluídas e encerradas (${closed.length})`}>
            <ul className="grid gap-1 text-sm">
              {closed.map((g) => (
                <li key={g.id}>
                  <Link href={`/metas/${g.id}`} className="hover:text-brand">
                    {g.title} · <span className="text-muted">{GOAL_STATUS[g.status]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Disclosure>
        )}
      </div>
    </>
  );
}

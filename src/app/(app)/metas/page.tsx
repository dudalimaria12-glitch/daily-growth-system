import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { PickerSelect } from "@/components/pickers";
import { SubmitButton } from "@/components/submit-button";
import { btnCls, Card, Disclosure, Empty, Field, inputCls, Options, Progress } from "@/components/ui";
import { createGoal } from "@/lib/actions/projects";
import { listPickers } from "@/lib/data/common";
import { deadline } from "@/lib/dates";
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
  const areaName = new Map(pickers.areas.map((a) => [a.id, a.name]));

  return (
    <>
      <PageHeader title="Metas" subtitle="Objetivos anuais, trimestrais e mensais, com progresso e próxima ação." />
      <div className="grid gap-4 xl:gap-5">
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

        <div className="grid gap-4 xl:grid-cols-3 xl:items-start xl:gap-5">
          {(Object.keys(GOAL_HORIZON) as (keyof typeof GOAL_HORIZON)[]).map((h) => {
            const list = open.filter((g) => g.horizon === h);
            const one = GOAL_HORIZON[h].toLowerCase();
            return (
              <Card
                key={h}
                title={`Metas ${one.replace(/al$/, "ais")}`}
                action={list.length > 0 ? <span className="text-sm leading-7 text-muted">{list.length}</span> : undefined}
              >
                {list.length === 0 ? (
                  <Empty>Nenhuma meta {one}.</Empty>
                ) : (
                  <ul className="-my-1 divide-y divide-line">
                    {list.map((g) => (
                      <li key={g.id}>
                        <Link href={`/metas/${g.id}`} className="group block rounded-lg py-3">
                          <p className="font-semibold text-pretty group-hover:text-brand">{g.title}</p>
                          <p className="mt-0.5 mb-2 text-sm text-muted">
                            {[g.area_id && areaName.get(g.area_id), g.due_date && `até ${deadline(g.due_date)}`, g.status !== "ativa" && GOAL_STATUS[g.status].toLowerCase()].filter(Boolean).join(" · ")}
                          </p>
                          <Progress value={g.progress} />
                          {g.next_step && (
                            <p className="mt-2 flex items-start gap-1.5 text-sm">
                              <ArrowRight size={15} aria-hidden className="mt-0.5 shrink-0 text-brand" />
                              <span className="min-w-0">
                                <span className="sr-only">Próxima ação: </span>
                                {g.next_step}
                              </span>
                            </p>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>

        {closed.length > 0 && (
          <Disclosure reveal summary={`Concluídas e encerradas (${closed.length})`}>
            <ul className="-my-1 divide-y divide-line text-sm">
              {closed.map((g) => (
                <li key={g.id}>
                  <Link href={`/metas/${g.id}`} className="flex min-h-11 items-center justify-between gap-3 hover:text-brand">
                    <span className="min-w-0 font-medium">{g.title}</span>
                    <span className="shrink-0 text-muted">{GOAL_STATUS[g.status].toLowerCase()}</span>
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

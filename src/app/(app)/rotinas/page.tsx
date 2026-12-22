import type { Metadata } from "next";
import { Pause, Play, Repeat, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { RoutineForm } from "@/components/routine-form";
import { SubmitButton } from "@/components/submit-button";
import { Badge, Card, Disclosure, Empty, iconBtnCls } from "@/components/ui";
import { createRoutine, deleteRoutine, toggleRoutine, updateRoutine } from "@/lib/actions/routines";
import { listPickers } from "@/lib/data/common";
import { getDb } from "@/lib/db";
import { describeRoutine, ROUTINE_HORIZON_DAYS, type Routine } from "@/lib/routines";

export const metadata: Metadata = { title: "Rotinas" };

export default async function RotinasPage() {
  const { supabase } = await getDb();
  const [routines, pickers] = await Promise.all([
    supabase
      .from("routines")
      .select("id, title, recurrence, area_id, start_time, end_time, notes, is_active, last_generated_on")
      .is("deleted_at", null)
      .order("is_active", { ascending: false })
      .order("title"),
    listPickers(),
  ]);
  const list = (routines.data ?? []) as Routine[];
  const active = list.filter((r) => r.is_active).length;
  const areaName = new Map(pickers.areas.map((a) => [a.id, a.title]));

  return (
    <>
      <PageHeader
        title="Rotinas"
        subtitle={`O que se repete vira tarefa sozinho: as rotinas ativas criam as tarefas dos próximos ${ROUTINE_HORIZON_DAYS} dias em Hoje, Semana e Calendário.`}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
        <Card title="Criar rotina">
          <RoutineForm action={createRoutine} areas={pickers.areas} />
        </Card>

        <Card title="Suas rotinas" action={<span className="text-sm text-muted">{active} {active === 1 ? "ativa" : "ativas"}</span>}>
          {list.length === 0 ? (
            <Empty>Nenhuma rotina ainda. Comece pelo que você faz toda semana: academia, plantões, aulas, pagar contas, gravar conteúdo.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {list.map((r) => (
                <li key={r.id} className="py-3">
                  <div className="flex items-start gap-2">
                    <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${r.is_active ? "bg-brand-soft text-brand" : "bg-surface-2 text-muted"}`}>
                      <Repeat size={15} aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-item font-medium ${r.is_active ? "" : "text-muted"}`}>{r.title}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-note text-muted">
                        <span>{describeRoutine(r)}</span>
                        {r.area_id && areaName.get(r.area_id) && <Badge>{areaName.get(r.area_id)}</Badge>}
                        {!r.is_active && <Badge tone="warn">pausada</Badge>}
                      </p>
                    </div>
                    <form action={toggleRoutine}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="active" value={r.is_active ? "1" : "0"} />
                      <SubmitButton pendingText="" className={iconBtnCls} title={r.is_active ? "Pausar" : "Retomar"}>
                        {r.is_active ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
                      </SubmitButton>
                    </form>
                    <form action={deleteRoutine}>
                      <input type="hidden" name="id" value={r.id} />
                      <SubmitButton pendingText="" className={iconBtnCls} title="Apagar rotina (as tarefas futuras abertas também saem)">
                        <Trash2 size={15} aria-hidden />
                      </SubmitButton>
                    </form>
                  </div>
                  <div className="mt-2 pl-10">
                    <Disclosure summary="Editar">
                      <RoutineForm action={updateRoutine} areas={pickers.areas} routine={r} submit="Salvar rotina" />
                    </Disclosure>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

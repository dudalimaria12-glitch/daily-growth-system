import { Check, Star, Trash2, ArrowRight } from "lucide-react";
import { deleteTask, postponeTask, toggleTaskDone, toggleTop3, updateTask, createTask } from "@/lib/actions/tasks";
import type { Option, Task } from "@/lib/data/common";
import { addDays, shortDate, timeOf, todayISO } from "@/lib/dates";
import { PRIORITY, TASK_STATUS } from "@/lib/options";
import { PickerSelect } from "./pickers";
import { SubmitButton } from "./submit-button";
import { Badge, btnCls, Empty, Field, iconBtnCls, inputCls, Options } from "./ui";

type Pickers = { areas: Option[]; projects: Option[] };

export function TaskList({
  tasks,
  empty = "Nada por aqui.",
  pickers,
  showDate = true,
}: {
  tasks: Task[];
  empty?: string;
  pickers?: Pickers;
  showDate?: boolean;
}) {
  if (tasks.length === 0) return <Empty>{empty}</Empty>;
  return (
    <ul className="divide-y divide-line">
      {tasks.map((t) => (
        <TaskRow key={t.id} task={t} pickers={pickers} showDate={showDate} />
      ))}
    </ul>
  );
}

function TaskRow({ task: t, pickers, showDate }: { task: Task; pickers?: Pickers; showDate: boolean }) {
  const today = todayISO();
  const done = t.status === "concluida";
  const late = !done && t.due_date !== null && t.due_date < today;
  const top3 = t.top3_on === today;

  return (
    <li className="py-2">
      <div className="flex items-start gap-2">
        <form action={toggleTaskDone}>
          <input type="hidden" name="id" value={t.id} />
          <input type="hidden" name="done" value={done ? "1" : "0"} />
          <SubmitButton
            pendingText=""
            title={done ? "Marcar como não feita" : "Concluir"}
            className={[
              "mt-0.5 grid size-6 place-items-center rounded-full border-2 transition",
              done ? "border-brand bg-brand text-on-brand" : "border-line hover:border-brand",
            ].join(" ")}
          >
            {done && <Check size={14} aria-hidden />}
          </SubmitButton>
        </form>

        <div className="min-w-0 flex-1">
          <details className="group">
            <summary className="cursor-pointer list-none">
              <span className={`text-sm ${done ? "text-muted line-through" : ""}`}>{t.title}</span>
              <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">
                {t.starts_at && <Badge tone="brand">{timeOf(t.starts_at)}{t.ends_at ? `–${timeOf(t.ends_at)}` : ""}</Badge>}
                {showDate && t.due_date && <Badge tone={late ? "danger" : "muted"}>{late ? "atrasada · " : ""}{shortDate(t.due_date, true)}</Badge>}
                {t.priority === 1 && !done && <Badge tone="danger">alta</Badge>}
                {t.status === "aguardando" && <Badge>aguardando{t.waiting_for ? `: ${t.waiting_for}` : ""}</Badge>}
                {t.status === "em_andamento" && <Badge tone="brand">em andamento</Badge>}
              </span>
            </summary>
            {t.description && <p className="mt-1 whitespace-pre-wrap text-xs text-muted">{t.description}</p>}
            <form action={updateTask} className="mt-2 grid gap-2 rounded-xl bg-surface-2 p-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={t.id} />
              <Field label="Título" className="sm:col-span-2">
                <input name="title" defaultValue={t.title} required className={inputCls} />
              </Field>
              <Field label="Descrição / checklist" className="sm:col-span-2">
                <textarea name="description" defaultValue={t.description ?? ""} rows={3} className={inputCls} />
              </Field>
              <Field label="Data">
                <input type="date" name="due_date" defaultValue={t.due_date ?? ""} className={inputCls} />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Início">
                  <input type="time" name="start_time" defaultValue={t.starts_at ? timeOf(t.starts_at) : ""} className={inputCls} />
                </Field>
                <Field label="Fim">
                  <input type="time" name="end_time" defaultValue={t.ends_at ? timeOf(t.ends_at) : ""} className={inputCls} />
                </Field>
              </div>
              <Field label="Status">
                <select name="status" defaultValue={t.status} className={inputCls}>
                  <Options map={TASK_STATUS} />
                </select>
              </Field>
              <Field label="Prioridade">
                <select name="priority" defaultValue={String(t.priority)} className={inputCls}>
                  <Options map={PRIORITY} />
                </select>
              </Field>
              <Field label="Aguardando quem/o quê">
                <input name="waiting_for" defaultValue={t.waiting_for ?? ""} className={inputCls} />
              </Field>
              {pickers ? (
                <>
                  <Field label="Área">
                    <PickerSelect name="area_id" options={pickers.areas} defaultValue={t.area_id} />
                  </Field>
                  <Field label="Projeto">
                    <PickerSelect name="project_id" options={pickers.projects} defaultValue={t.project_id} />
                  </Field>
                </>
              ) : (
                <>
                  <input type="hidden" name="area_id" value={t.area_id ?? ""} />
                  <input type="hidden" name="project_id" value={t.project_id ?? ""} />
                </>
              )}
              <div className="flex items-end sm:col-span-2">
                <SubmitButton className={btnCls}>Salvar tarefa</SubmitButton>
              </div>
            </form>
          </details>
        </div>

        {!done && (
          <form action={toggleTop3}>
            <input type="hidden" name="id" value={t.id} />
            <input type="hidden" name="on" value={top3 ? "1" : "0"} />
            <SubmitButton pendingText="" title={top3 ? "Tirar do Top 3 de hoje" : "Colocar no Top 3 de hoje"} className={iconBtnCls}>
              <Star size={16} aria-hidden className={top3 ? "fill-brand text-brand" : ""} />
            </SubmitButton>
          </form>
        )}
        {!done && (late || t.due_date === today) && (
          <form action={postponeTask}>
            <input type="hidden" name="id" value={t.id} />
            <input type="hidden" name="to" value={addDays(today, 1)} />
            <SubmitButton pendingText="" title="Passar para amanhã" className={iconBtnCls}>
              <ArrowRight size={16} aria-hidden />
            </SubmitButton>
          </form>
        )}
        <form action={deleteTask}>
          <input type="hidden" name="id" value={t.id} />
          <SubmitButton pendingText="" title="Apagar (vai para a lixeira)" className={iconBtnCls}>
            <Trash2 size={15} aria-hidden />
          </SubmitButton>
        </form>
      </div>
    </li>
  );
}

/** Formulário curto para adicionar tarefa. Campos extras ficam escondidos atrás de "mais opções". */
export function QuickTaskForm({
  placeholder = "Nova tarefa…",
  defaults = {},
  pickers,
  withDate = true,
  withTime = false,
}: {
  placeholder?: string;
  defaults?: { due_date?: string; area_id?: string; project_id?: string; goal_id?: string; today?: boolean; top3?: boolean };
  pickers?: Pickers;
  withDate?: boolean;
  withTime?: boolean;
}) {
  return (
    <form action={createTask} className="grid gap-2">
      {defaults.today && <input type="hidden" name="today" value="1" />}
      {defaults.top3 && <input type="hidden" name="top3" value="1" />}
      {defaults.project_id && <input type="hidden" name="project_id" value={defaults.project_id} />}
      {defaults.goal_id && <input type="hidden" name="goal_id" value={defaults.goal_id} />}
      {defaults.area_id && !pickers && <input type="hidden" name="area_id" value={defaults.area_id} />}
      <div className={`flex gap-2 ${withDate ? "flex-wrap sm:flex-nowrap" : ""}`}>
        <input name="title" required placeholder={placeholder} className={`${inputCls} ${withDate ? "basis-full sm:basis-auto" : ""}`} aria-label="Título da tarefa" />
        {withDate && (
          <input type="date" name="due_date" defaultValue={defaults.due_date ?? ""} className={`${inputCls} flex-1 sm:w-auto! sm:flex-none`} aria-label="Data" />
        )}
        <SubmitButton className={btnCls} pendingText="…">Adicionar</SubmitButton>
      </div>
      {(withTime || pickers) && (
        <div className="flex flex-wrap gap-2">
          {withTime && (
            <>
              <input type="time" name="start_time" className={`${inputCls} w-auto!`} aria-label="Início" />
              <input type="time" name="end_time" className={`${inputCls} w-auto!`} aria-label="Fim" />
            </>
          )}
          {pickers && (
            <>
              <div className="min-w-40 flex-1">
                <PickerSelect name="area_id" options={pickers.areas} empty="Área (opcional)" defaultValue={defaults.area_id} label="Área" />
              </div>
              {!defaults.project_id && (
                <div className="min-w-40 flex-1">
                  <PickerSelect name="project_id" options={pickers.projects} empty="Projeto (opcional)" label="Projeto" />
                </div>
              )}
            </>
          )}
        </div>
      )}
    </form>
  );
}

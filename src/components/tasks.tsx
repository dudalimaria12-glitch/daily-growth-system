import { ArrowRight, Check, Star, Trash2 } from "lucide-react";
import { deleteTask, postponeTask, toggleTaskDone, toggleTop3, updateTask, createTask } from "@/lib/actions/tasks";
import type { Option, Task } from "@/lib/data/common";
import { addDays, shortDate, timeOf, todayISO } from "@/lib/dates";
import { PRIORITY, TASK_STATUS } from "@/lib/options";
import { PickerSelect } from "./pickers";
import { SubmitButton } from "./submit-button";
import { Badge, btnCls, btnKiteCls, Empty, Extras, Field, iconBtnCls, inputCls, Options } from "./ui";

type Pickers = { areas: Option[]; projects: Option[] };

export function TaskList({
  tasks,
  empty = "Nada por aqui.",
  pickers,
  showDate = true,
  onSea = false,
}: {
  tasks: Task[];
  empty?: string;
  pickers?: Pickers;
  showDate?: boolean;
  /** Lista sobre o verde-mar (Top 3 no painel do dia). */
  onSea?: boolean;
}) {
  if (tasks.length === 0) return onSea ? <p className="text-sm text-pretty text-on-sea-muted">{empty}</p> : <Empty>{empty}</Empty>;
  return (
    <ul className={`@container -mb-2 divide-y ${onSea ? "divide-sea-2" : "divide-line"}`}>
      {tasks.map((t) => (
        <TaskRow key={t.id} task={t} pickers={pickers} showDate={showDate} onSea={onSea} />
      ))}
    </ul>
  );
}

function TaskRow({ task: t, pickers, showDate, onSea }: { task: Task; pickers?: Pickers; showDate: boolean; onSea: boolean }) {
  const today = todayISO();
  const done = t.status === "concluida";
  const late = !done && t.due_date !== null && t.due_date < today;
  const top3 = t.top3_on === today;
  const canPostpone = !done && (late || t.due_date === today);
  const textBtnCls = "inline-flex min-h-10 cursor-pointer items-center gap-1.5 text-sm font-semibold disabled:opacity-55";
  const day = t.due_date === today ? "hoje" : t.due_date === addDays(today, 1) ? "amanhã" : shortDate(t.due_date, true);
  const iconCls = onSea
    ? "grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg text-on-sea-muted transition-colors hover:bg-sea-2 hover:text-on-sea disabled:opacity-55"
    : iconBtnCls;
  const checkCls = done
    ? onSea
      ? "border-kite-air bg-kite-air text-on-kite-air"
      : "border-brand bg-brand text-on-brand"
    : onSea
      ? "border-kite-air text-transparent group-hover/check:text-kite-air"
      : `text-transparent group-hover/check:border-brand group-hover/check:text-brand ${top3 ? "border-kite" : "border-field"}`;

  return (
    <li className="group/row py-1">
      <div className="flex items-start gap-1">
        <form action={toggleTaskDone} className="-ml-2">
          <input type="hidden" name="id" value={t.id} />
          <input type="hidden" name="done" value={done ? "1" : "0"} />
          <SubmitButton
            pendingText=""
            title={done ? "Marcar como não feita" : "Concluir"}
            className="group/check grid size-10 cursor-pointer place-items-center rounded-lg disabled:opacity-55"
          >
            <span
              className={`grid size-6 place-items-center rounded-full border-2 transition-colors ${checkCls}`}
            >
              <Check size={14} strokeWidth={3} aria-hidden />
            </span>
          </SubmitButton>
        </form>

        <div className="min-w-0 flex-1">
          <details className="group">
            <summary className={`flex min-h-10 cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 rounded-lg py-1.5 ${onSea ? "" : "transition-colors hover:text-brand"}`}>
              <span className={`min-w-0 text-item leading-snug break-words ${done ? `line-through ${onSea ? "text-on-sea-muted" : "text-muted"}` : "font-medium"}`}>{t.title}</span>
              <span className="inline-flex flex-wrap gap-1 empty:hidden">
                {t.starts_at && <Badge tone={done || late ? "muted" : "sun"}>{timeOf(t.starts_at)}{t.ends_at ? ` às ${timeOf(t.ends_at)}` : ""}</Badge>}
                {showDate && t.due_date && !(onSea && t.due_date === today) && <Badge tone={late ? "danger" : "muted"}>{late ? `atrasada, ${day}` : day}</Badge>}
                {t.priority === 1 && !done && <Badge tone="danger">alta</Badge>}
                {t.status === "aguardando" && <Badge>aguardando{t.waiting_for ? `: ${t.waiting_for}` : ""}</Badge>}
                {t.status === "em_andamento" && <Badge tone="brand">em andamento</Badge>}
              </span>
            </summary>
            {t.description && <p className={`mb-2 text-sm whitespace-pre-wrap ${onSea ? "text-on-sea-muted" : "text-muted"}`}>{t.description}</p>}
            <form action={updateTask} className="off-sea mt-1 mb-2 grid gap-3 rounded-xl bg-bg p-3 text-fg @max-md:-ml-9 @md:grid-cols-2">
              <input type="hidden" name="id" value={t.id} />
              <Field label="Título" className="@md:col-span-2">
                <input name="title" defaultValue={t.title} required className={inputCls} />
              </Field>
              <Field label="Descrição / checklist" className="@md:col-span-2">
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
              <div className="flex items-end @md:col-span-2">
                <SubmitButton className={btnCls}>Salvar tarefa</SubmitButton>
              </div>
            </form>
            {/* Em colunas estreitas, os atalhos da linha dão lugar ao formulário e vêm para cá. */}
            <div className="mb-2 flex flex-wrap gap-x-5 @max-md:-ml-9 @md:hidden">
              {!done && (
                <form action={toggleTop3}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="on" value={top3 ? "1" : "0"} />
                  <SubmitButton pendingText="Salvando…" className={`${textBtnCls} ${onSea ? "text-on-sea" : "text-brand"}`}>
                    <Star size={15} aria-hidden /> {top3 ? "Tirar do Top 3" : "Colocar no Top 3"}
                  </SubmitButton>
                </form>
              )}
              {canPostpone && (
                <form action={postponeTask}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="to" value={addDays(today, 1)} />
                  <SubmitButton pendingText="Passando…" className={`${textBtnCls} ${onSea ? "text-on-sea" : "text-brand"}`}>
                    <ArrowRight size={15} aria-hidden /> Passar para amanhã
                  </SubmitButton>
                </form>
              )}
              <form action={deleteTask}>
                <input type="hidden" name="id" value={t.id} />
                <SubmitButton pendingText="Apagando…" className={`${textBtnCls} ${onSea ? "text-on-sea" : "text-danger"}`}>
                  <Trash2 size={15} aria-hidden /> Apagar tarefa
                </SubmitButton>
              </form>
            </div>
          </details>
        </div>

        <div className="flex shrink-0 gap-1 @max-md:group-has-[details[open]]/row:hidden">
          {!done && (
            <form action={toggleTop3}>
              <input type="hidden" name="id" value={t.id} />
              <input type="hidden" name="on" value={top3 ? "1" : "0"} />
              <SubmitButton pendingText="" title={top3 ? "Tirar do Top 3 de hoje" : "Colocar no Top 3 de hoje"} className={iconCls}>
                <Star size={18} aria-hidden className={top3 ? (onSea ? "fill-kite-air text-kite-air" : "fill-kite text-kite") : ""} />
              </SubmitButton>
            </form>
          )}
          {canPostpone && (
            <form action={postponeTask} className="hidden @2xs:block">
              <input type="hidden" name="id" value={t.id} />
              <input type="hidden" name="to" value={addDays(today, 1)} />
              <SubmitButton pendingText="" title="Passar para amanhã" className={iconCls}>
                <ArrowRight size={18} aria-hidden />
              </SubmitButton>
            </form>
          )}
          <form action={deleteTask} className="hidden @md:block">
            <input type="hidden" name="id" value={t.id} />
            <SubmitButton pendingText="" title="Apagar (vai para a lixeira)" className={iconCls}>
              <Trash2 size={15} aria-hidden />
            </SubmitButton>
          </form>
        </div>
      </div>
    </li>
  );
}

/** Formulário curto para adicionar tarefa. Campos extras ficam atrás de "Horário, área e projeto". */
export function QuickTaskForm({
  placeholder = "Nova tarefa…",
  defaults = {},
  pickers,
  withDate = true,
  withTime = false,
  expanded = false,
  onSea = false,
}: {
  placeholder?: string;
  defaults?: { due_date?: string; area_id?: string; project_id?: string; goal_id?: string; today?: boolean; top3?: boolean };
  pickers?: Pickers;
  withDate?: boolean;
  withTime?: boolean;
  /** Já mostra horário, área e projeto (telas de compromisso). */
  expanded?: boolean;
  onSea?: boolean;
}) {
  const extras = [withTime && "horário", pickers && "área", pickers && !defaults.project_id && "projeto"].filter(Boolean) as string[];
  const extrasLabel = extras.length > 1 ? `${extras.slice(0, -1).join(", ")} e ${extras.at(-1)}` : extras[0];
  return (
    <form action={createTask} className="@container grid grid-cols-1 gap-2">
      {defaults.today && <input type="hidden" name="today" value="1" />}
      {defaults.top3 && <input type="hidden" name="top3" value="1" />}
      {defaults.project_id && <input type="hidden" name="project_id" value={defaults.project_id} />}
      {defaults.goal_id && <input type="hidden" name="goal_id" value={defaults.goal_id} />}
      {defaults.area_id && !pickers && <input type="hidden" name="area_id" value={defaults.area_id} />}
      <div className={`flex gap-2 ${withDate ? "flex-wrap @lg:flex-nowrap" : ""}`}>
        <input name="title" required placeholder={placeholder} className={`${inputCls} ${withDate ? "basis-full @lg:basis-auto" : ""}`} aria-label="Título da tarefa" />
        {withDate && (
          <input type="date" name="due_date" defaultValue={defaults.due_date ?? ""} className={`${inputCls} flex-1 basis-32 @lg:w-auto! @lg:flex-none`} aria-label="Data" />
        )}
        <SubmitButton className={onSea ? btnKiteCls : btnCls} pendingText="…">
          Adicionar
        </SubmitButton>
      </div>
      {extras.length > 0 && (
        <Extras open={expanded} label={extrasLabel.charAt(0).toUpperCase() + extrasLabel.slice(1)}>
          <div className="flex flex-wrap gap-2">
            {withTime && (
              <div className="flex w-full gap-2 @lg:w-auto">
                <input type="time" name="start_time" className={`${inputCls} flex-1 @lg:w-auto! @lg:flex-none`} aria-label="Início" />
                <input type="time" name="end_time" className={`${inputCls} flex-1 @lg:w-auto! @lg:flex-none`} aria-label="Fim" />
              </div>
            )}
            {pickers && (
              <>
                <div className="min-w-0 flex-1 basis-40">
                  <PickerSelect name="area_id" options={pickers.areas} empty="Área (opcional)" defaultValue={defaults.area_id} label="Área" />
                </div>
                {!defaults.project_id && (
                  <div className="min-w-0 flex-1 basis-40">
                    <PickerSelect name="project_id" options={pickers.projects} empty="Projeto (opcional)" label="Projeto" />
                  </div>
                )}
              </>
            )}
          </div>
        </Extras>
      )}
    </form>
  );
}

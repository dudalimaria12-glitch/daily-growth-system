import type { Option } from "@/lib/data/common";
import { parseRule, WEEKDAYS, type Routine } from "@/lib/routines";
import { PickerSelect } from "./pickers";
import { SubmitButton } from "./submit-button";
import { btnCls, Field, inputCls } from "./ui";

/** Formulário de rotina (nova ou edição). Sem JavaScript: os campos que não valem para a frequência escolhida são ignorados. */
export function RoutineForm({
  action,
  areas,
  routine,
  submit = "Criar rotina",
}: {
  action: (fd: FormData) => Promise<void>;
  areas: Option[];
  routine?: Routine;
  submit?: string;
}) {
  const rule = routine ? parseRule(routine.recurrence) : null;
  const freq = rule?.freq ?? "WEEKLY";
  const days = rule?.byDay ?? [];
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      {routine && <input type="hidden" name="id" value={routine.id} />}
      <input type="hidden" name="back" value="/rotinas" />
      <Field label="O que se repete" className="sm:col-span-2">
        <input name="title" required defaultValue={routine?.title} placeholder="Ex.: Academia, pagar contas, plantão, estudar questões…" className={inputCls} />
      </Field>
      <Field label="Frequência">
        <select name="freq" defaultValue={freq} className={inputCls}>
          <option value="DAILY">Todo dia</option>
          <option value="WEEKLY">Em dias da semana</option>
          <option value="MONTHLY">Uma vez por mês</option>
        </select>
      </Field>
      <Field label="Dia do mês (se mensal)">
        <input type="number" name="month_day" min={1} max={31} defaultValue={rule?.byMonthDay[0] ?? 5} className={inputCls} />
      </Field>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-note font-medium text-muted">Dias da semana (se semanal)</legend>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map(([k, label]) => (
            <label key={k} className="cursor-pointer">
              <input type="checkbox" name="byday" value={k} defaultChecked={days.includes(k)} className="peer sr-only" />
              <span className="inline-grid min-h-11 min-w-12 place-items-center rounded-xl bg-surface-2 px-2 text-sm font-medium transition-colors peer-checked:bg-brand peer-checked:text-on-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand">
                {label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Início (opcional)">
          <input type="time" name="start_time" defaultValue={routine?.start_time?.slice(0, 5) ?? ""} className={inputCls} />
        </Field>
        <Field label="Fim">
          <input type="time" name="end_time" defaultValue={routine?.end_time?.slice(0, 5) ?? ""} className={inputCls} />
        </Field>
      </div>
      <Field label="Área">
        <PickerSelect name="area_id" options={areas} defaultValue={routine?.area_id} label="Área" />
      </Field>
      <Field label="Observações (vão para a descrição de cada tarefa)" className="sm:col-span-2">
        <textarea name="notes" rows={2} defaultValue={routine?.notes ?? ""} className={inputCls} />
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton className={btnCls}>{submit}</SubmitButton>
      </div>
    </form>
  );
}

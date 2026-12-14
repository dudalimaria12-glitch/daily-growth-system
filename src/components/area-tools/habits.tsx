import { Check, Trash2 } from "lucide-react";
import { createHabit, deleteHabit, toggleHabit } from "@/lib/actions/areas";
import { addDays, mondayOf, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { SubmitButton } from "../submit-button";
import { btnCls, Card, Empty, iconBtnCls, inputCls } from "../ui";

type Habit = { id: string; title: string; target_per_week: number; area_id: string | null };

const WEEK = ["S", "T", "Q", "Q", "S", "S", "D"];

/** Hábitos da semana com marcação por dia. Sem métricas punitivas: só a meta semanal. */
export async function HabitWeek({
  areaId,
  compact = false,
  title = "Hábitos da semana",
  suggestions = [],
}: {
  areaId?: string;
  compact?: boolean;
  title?: string;
  suggestions?: string[];
}) {
  const { supabase } = await getDb();
  const today = todayISO();
  const monday = mondayOf(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  let q = supabase.from("habits").select("id, title, target_per_week, area_id").is("deleted_at", null).eq("is_active", true).order("created_at");
  if (areaId) q = q.eq("area_id", areaId);
  const habits = ((await q).data ?? []) as Habit[];
  if (compact && habits.length === 0) return null;

  const logs = habits.length
    ? (((
        await supabase
          .from("habit_logs")
          .select("habit_id, done_on")
          .in("habit_id", habits.map((h) => h.id))
          .gte("done_on", days[0])
          .lte("done_on", days[6])
      ).data ?? []) as { habit_id: string; done_on: string }[])
    : [];
  const done = new Set(logs.map((l) => `${l.habit_id}:${l.done_on}`));

  return (
    <Card title={title}>
      {habits.length === 0 ? (
        <Empty>Nenhum hábito ainda. Comece com um ou dois, bem simples.</Empty>
      ) : (
        <ul className="grid gap-3">
          {habits.map((h) => {
            const count = days.filter((d) => done.has(`${h.id}:${d}`)).length;
            return (
              <li key={h.id} className="flex flex-wrap items-center gap-2">
                <div className="min-w-32 flex-1">
                  <p className="text-sm font-medium">{h.title}</p>
                  <p className="text-xs text-muted">
                    {count}/{h.target_per_week} na semana{count >= h.target_per_week ? " ✓" : ""}
                  </p>
                </div>
                <div className="flex gap-1">
                  {(compact ? [today] : days).map((d, i) => {
                    const on = done.has(`${h.id}:${d}`);
                    const future = d > today;
                    return (
                      <form key={d} action={toggleHabit}>
                        <input type="hidden" name="habit_id" value={h.id} />
                        <input type="hidden" name="day" value={d} />
                        <SubmitButton
                          pendingText=""
                          title={`${on ? "Desmarcar" : "Marcar"} ${d}`}
                          className={[
                            "grid size-8 place-items-center rounded-lg border text-xs transition",
                            on ? "border-brand bg-brand text-on-brand" : "border-line text-muted hover:border-brand",
                            future ? "opacity-40" : "",
                            d === today && !on ? "border-brand" : "",
                          ].join(" ")}
                        >
                          {on ? <Check size={14} aria-hidden /> : compact ? "Hoje" : WEEK[i]}
                        </SubmitButton>
                      </form>
                    );
                  })}
                </div>
                {!compact && (
                  <form action={deleteHabit}>
                    <input type="hidden" name="id" value={h.id} />
                    <SubmitButton pendingText="" title="Remover hábito" className={iconBtnCls}>
                      <Trash2 size={14} aria-hidden />
                    </SubmitButton>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!compact && (
        <form action={createHabit} className="mt-4 flex flex-wrap gap-2">
          {areaId && <input type="hidden" name="area_id" value={areaId} />}
          <input name="title" required placeholder="Novo hábito (ex.: treino, leitura)" list={`sug-${areaId ?? "all"}`} className={`${inputCls} min-w-40 flex-1`} aria-label="Hábito" />
          <datalist id={`sug-${areaId ?? "all"}`}>
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <select name="target_per_week" defaultValue="3" className={`${inputCls} w-auto!`} aria-label="Vezes por semana">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                {n}x/semana
              </option>
            ))}
          </select>
          <SubmitButton className={btnCls}>Adicionar</SubmitButton>
        </form>
      )}
    </Card>
  );
}

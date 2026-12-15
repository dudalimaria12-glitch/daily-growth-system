"use server";

import { check, getDb } from "@/lib/db";
import { int, oneOf, required, str, time, uuid } from "@/lib/form";
import { todayISO } from "@/lib/dates";
import { ensureRoutineTasks, WEEKDAYS } from "@/lib/routines";
import { nowISO, refresh } from "./shared";

function ruleFrom(fd: FormData) {
  const freq = oneOf(fd, "freq", ["DAILY", "WEEKLY", "MONTHLY"] as const) ?? "WEEKLY";
  if (freq === "DAILY") return "FREQ=DAILY";
  if (freq === "MONTHLY") {
    const day = int(fd, "month_day");
    return `FREQ=MONTHLY;BYMONTHDAY=${day && day >= 1 && day <= 31 ? day : 1}`;
  }
  const valid = WEEKDAYS.map(([k]) => k as string);
  const days = fd.getAll("byday").filter((v): v is string => typeof v === "string" && valid.includes(v));
  return `FREQ=WEEKLY;BYDAY=${(days.length ? days : ["MO"]).join(",")}`;
}

function fields(fd: FormData) {
  const start = time(fd, "start_time");
  const end = time(fd, "end_time");
  return {
    title: required(fd, "title", 300),
    recurrence: ruleFrom(fd),
    area_id: uuid(fd, "area_id"),
    start_time: start,
    end_time: start && end && end > start ? end : null,
    notes: str(fd, "notes", 2000),
  };
}

/** Apaga as tarefas futuras ainda abertas de uma rotina (para gerar de novo com a regra nova). */
async function clearFuture(routineId: string) {
  const { supabase } = await getDb();
  check(await supabase.from("tasks").delete().eq("routine_id", routineId).gte("due_date", todayISO()).neq("status", "concluida"));
}

export async function createRoutine(fd: FormData) {
  const { supabase, user } = await getDb();
  check(await supabase.from("routines").insert({ user_id: user.id, ...fields(fd) }));
  await ensureRoutineTasks();
  refresh(fd);
}

export async function updateRoutine(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  await clearFuture(id);
  check(await supabase.from("routines").update({ ...fields(fd), last_generated_on: null }).eq("id", id));
  await ensureRoutineTasks();
  refresh(fd);
}

export async function toggleRoutine(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  const active = fd.get("active") === "1";
  if (active) await clearFuture(id);
  check(await supabase.from("routines").update({ is_active: !active, last_generated_on: null }).eq("id", id));
  refresh(fd);
}

export async function deleteRoutine(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  await clearFuture(id);
  check(await supabase.from("routines").update({ deleted_at: nowISO(), is_active: false }).eq("id", id));
  refresh(fd);
}

"use server";

import { check, getDb } from "@/lib/db";
import { date, int, oneOf, required, str, time, uuid } from "@/lib/form";
import { localTimestamp, todayISO } from "@/lib/dates";
import { keys, TASK_STATUS } from "@/lib/options";
import { pushTask } from "@/lib/google/calendar";
import { nowISO, refresh } from "./shared";

export async function createTask(fd: FormData) {
  const { supabase, user } = await getDb();
  const due = date(fd, "due_date") ?? (fd.get("today") ? todayISO() : null);
  const start = time(fd, "start_time");
  const end = time(fd, "end_time");
  const priority = int(fd, "priority");
  const created = check(
    await supabase.from("tasks").insert({
      user_id: user.id,
      title: required(fd, "title"),
      description: str(fd, "description"),
      due_date: due,
      starts_at: due && start ? localTimestamp(due, start) : null,
      ends_at: due && start && end && end > start ? localTimestamp(due, end) : null,
      area_id: uuid(fd, "area_id"),
      project_id: uuid(fd, "project_id"),
      goal_id: uuid(fd, "goal_id"),
      priority: priority && priority >= 1 && priority <= 4 ? priority : 2,
      estimate_min: int(fd, "estimate_min"),
      top3_on: fd.get("top3") ? todayISO() : null,
    }).select("id, starts_at").single(),
  );
  if (created?.starts_at) await pushTask(created.id);
  refresh(fd);
}

export async function toggleTaskDone(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  const done = fd.get("done") === "1";
  if (!id) return;
  check(
    await supabase
      .from("tasks")
      .update(done ? { status: "proxima", completed_at: null } : { status: "concluida", completed_at: nowISO() })
      .eq("id", id),
  );
  await pushTask(id);
  refresh();
}

export async function toggleTop3(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  const on = fd.get("on") === "1";
  check(await supabase.from("tasks").update({ top3_on: on ? null : todayISO() }).eq("id", id));
  refresh();
}

export async function updateTask(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  const due = date(fd, "due_date");
  const start = time(fd, "start_time");
  const end = time(fd, "end_time");
  const status = oneOf(fd, "status", keys(TASK_STATUS));
  const priority = int(fd, "priority");
  check(
    await supabase
      .from("tasks")
      .update({
        title: required(fd, "title"),
        description: str(fd, "description"),
        due_date: due,
        starts_at: due && start ? localTimestamp(due, start) : null,
        ends_at: due && start && end && end > start ? localTimestamp(due, end) : null,
        area_id: uuid(fd, "area_id"),
        project_id: uuid(fd, "project_id"),
        ...(status ? { status, completed_at: status === "concluida" ? nowISO() : null } : {}),
        ...(priority && priority >= 1 && priority <= 4 ? { priority } : {}),
        waiting_for: str(fd, "waiting_for"),
      })
      .eq("id", id),
  );
  await pushTask(id);
  refresh(fd);
}

export async function deleteTask(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("tasks").update({ deleted_at: nowISO() }).eq("id", id));
  await pushTask(id);
  refresh(fd);
}

export async function postponeTask(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  const to = date(fd, "to");
  if (!id || !to) return;
  check(await supabase.from("tasks").update({ due_date: to, starts_at: null, ends_at: null }).eq("id", id));
  await pushTask(id);
  refresh();
}

"use server";

import { redirect } from "next/navigation";
import { check, getDb } from "@/lib/db";
import { date, int, oneOf, required, str, uuid } from "@/lib/form";
import { GOAL_HORIZON, GOAL_STATUS, keys, PROJECT_STATUS } from "@/lib/options";
import { nowISO, refresh } from "./shared";

export async function createProject(fd: FormData) {
  const { supabase, user } = await getDb();
  check(
    await supabase.from("projects").insert({
      user_id: user.id,
      title: required(fd, "title"),
      outcome: str(fd, "outcome"),
      area_id: uuid(fd, "area_id"),
      goal_id: uuid(fd, "goal_id"),
      due_date: date(fd, "due_date"),
      status: oneOf(fd, "status", keys(PROJECT_STATUS)) ?? "ativo",
    }),
  );
  refresh(fd);
}

export async function updateProject(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(
    await supabase
      .from("projects")
      .update({
        title: required(fd, "title"),
        outcome: str(fd, "outcome"),
        notes: str(fd, "notes", 20000),
        area_id: uuid(fd, "area_id"),
        goal_id: uuid(fd, "goal_id"),
        due_date: date(fd, "due_date"),
        status: oneOf(fd, "status", keys(PROJECT_STATUS)) ?? "ativo",
      })
      .eq("id", id),
  );
  refresh(fd);
}

export async function setProjectStatus(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  const status = oneOf(fd, "status", keys(PROJECT_STATUS));
  if (!id || !status) return;
  check(await supabase.from("projects").update({ status }).eq("id", id));
  refresh();
}

export async function deleteProject(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("projects").update({ deleted_at: nowISO() }).eq("id", id));
  refresh();
  redirect("/projetos");
}

export async function createGoal(fd: FormData) {
  const { supabase, user } = await getDb();
  check(
    await supabase.from("goals").insert({
      user_id: user.id,
      title: required(fd, "title"),
      horizon: oneOf(fd, "horizon", keys(GOAL_HORIZON)) ?? "ano",
      area_id: uuid(fd, "area_id"),
      parent_goal_id: uuid(fd, "parent_goal_id"),
      why_it_matters: str(fd, "why_it_matters"),
      success_measure: str(fd, "success_measure"),
      due_date: date(fd, "due_date"),
      next_step: str(fd, "next_step"),
    }),
  );
  refresh(fd);
}

export async function updateGoal(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  const progress = int(fd, "progress");
  check(
    await supabase
      .from("goals")
      .update({
        title: required(fd, "title"),
        horizon: oneOf(fd, "horizon", keys(GOAL_HORIZON)) ?? "ano",
        status: oneOf(fd, "status", keys(GOAL_STATUS)) ?? "ativa",
        area_id: uuid(fd, "area_id"),
        parent_goal_id: uuid(fd, "parent_goal_id"),
        why_it_matters: str(fd, "why_it_matters"),
        success_measure: str(fd, "success_measure"),
        obstacles: str(fd, "obstacles"),
        reward: str(fd, "reward"),
        next_step: str(fd, "next_step"),
        due_date: date(fd, "due_date"),
        ...(progress !== null ? { progress: Math.max(0, Math.min(100, progress)) } : {}),
      })
      .eq("id", id),
  );
  refresh(fd);
}

export async function setGoalProgress(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  const progress = int(fd, "progress");
  if (!id || progress === null) return;
  check(await supabase.from("goals").update({ progress: Math.max(0, Math.min(100, progress)) }).eq("id", id));
  refresh();
}

export async function deleteGoal(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("goals").update({ deleted_at: nowISO() }).eq("id", id));
  refresh();
  redirect("/metas");
}

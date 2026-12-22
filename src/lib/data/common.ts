import "server-only";
import { customEmoji } from "@/lib/areas";
import { createClient } from "@/lib/supabase/server";

export type Task = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: number;
  due_date: string | null;
  starts_at: string | null;
  ends_at: string | null;
  top3_on: string | null;
  area_id: string | null;
  project_id: string | null;
  goal_id: string | null;
  waiting_for: string | null;
  completed_at: string | null;
  calendar_event_id: string | null;
};

export const TASK_COLS =
  "id, title, description, status, priority, due_date, starts_at, ends_at, top3_on, area_id, project_id, goal_id, waiting_for, completed_at, calendar_event_id";

export type Option = { id: string; title: string };
export type AreaOption = Option & { name: string; icon: string | null; template: string | null };

/** Projetos e metas abertos, para os seletores dos formulários. */
export async function listPickers() {
  const supabase = await createClient();
  const [areas, projects, goals] = await Promise.all([
    supabase.from("areas").select("id, name, icon, template").is("deleted_at", null).is("archived_at", null).order("position"),
    supabase.from("projects").select("id, title").is("deleted_at", null).in("status", ["planejado", "ativo", "pausado"]).order("title"),
    supabase.from("goals").select("id, title").is("deleted_at", null).in("status", ["ideia", "ativa", "pausada"]).order("title"),
  ]);
  return {
    areas: ((areas.data ?? []) as Omit<AreaOption, "title">[]).map((a) => ({
      ...a,
      title: `${customEmoji(a.template, a.icon) ?? ""} ${a.name}`.trim(),
    })),
    projects: (projects.data ?? []) as Option[],
    goals: (goals.data ?? []) as Option[],
  };
}

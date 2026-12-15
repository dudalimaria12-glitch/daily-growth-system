"use server";

import { check, getDb } from "@/lib/db";
import { bool, oneOf, required, str, uuid } from "@/lib/form";
import {
  CATEGORY_TO_AREA_TEMPLATE,
  CATEGORY_TO_CONTENT_CONTEXT,
  IDEA_CATEGORY,
  IDEA_KIND,
  type IdeaCategory,
} from "@/lib/ideas/options";
import { keys } from "@/lib/options";
import { nowISO, refresh } from "./shared";

type Idea = { id: string; title: string; summary: string | null; next_step: string | null; category: IdeaCategory };

export async function updateIdea(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  const tags = (str(fd, "tags", 200) ?? "")
    .split(",")
    .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
    .filter(Boolean)
    .slice(0, 5);
  check(
    await supabase
      .from("ideas")
      .update({
        title: required(fd, "title", 200),
        summary: str(fd, "summary", 5000),
        next_step: str(fd, "next_step", 500),
        category: oneOf(fd, "category", keys(IDEA_CATEGORY)) ?? "outro",
        kind: oneOf(fd, "kind", keys(IDEA_KIND)) ?? "ideia",
        tags,
      })
      .eq("id", id),
  );
  refresh(fd);
}

export async function starIdea(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("ideas").update({ starred: bool(fd, "starred") }).eq("id", id));
  refresh(fd);
}

export async function archiveIdea(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("ideas").update({ archived_at: bool(fd, "restore") ? null : nowISO() }).eq("id", id));
  refresh(fd);
}

export async function deleteIdea(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("ideas").update({ deleted_at: nowISO() }).eq("id", id));
  refresh(fd);
}

/** Transforma a ideia em tarefa, conteúdo ou nota da biblioteca, na área certa. */
export async function convertIdea(fd: FormData) {
  const { supabase, user } = await getDb();
  const id = uuid(fd, "id");
  const to = oneOf(fd, "to", ["tasks", "content_items", "library_items"] as const);
  if (!id || !to) return;
  const idea = check(
    await supabase.from("ideas").select("id, title, summary, next_step, category").eq("id", id).single(),
  ) as Idea;

  let areaId: string | null = null;
  const template = CATEGORY_TO_AREA_TEMPLATE[idea.category];
  if (template && to !== "content_items") {
    const { data } = await supabase
      .from("areas")
      .select("id")
      .eq("template", template)
      .is("deleted_at", null)
      .order("position")
      .limit(1);
    areaId = (data?.[0]?.id as string | undefined) ?? null;
  }

  const notes = [idea.summary, idea.next_step ? `Próximo passo: ${idea.next_step}` : null].filter(Boolean).join("\n\n") || null;
  const rows = {
    tasks: { title: idea.next_step && fd.get("use_step") ? idea.next_step : idea.title, description: notes, area_id: areaId },
    content_items: {
      title: idea.title,
      context: CATEGORY_TO_CONTENT_CONTEXT[idea.category] ?? "daily",
      status: "ideia",
      objective: idea.summary,
    },
    library_items: { title: idea.title, body: notes, kind: "nota", area_id: areaId },
  }[to];

  const created = check(await supabase.from(to).insert({ user_id: user.id, ...rows }).select("id").single()) as { id: string };
  check(await supabase.from("ideas").update({ converted_table: to, converted_id: created.id }).eq("id", id));
  refresh(fd);
}

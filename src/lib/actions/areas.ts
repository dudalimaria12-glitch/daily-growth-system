"use server";

import { check, getDb } from "@/lib/db";
import { bool, date, int, money, oneOf, required, str, uuid } from "@/lib/form";
import { addDays, todayISO } from "@/lib/dates";
import { CONTACT_STAGE, CONTENT_FORMAT, CONTENT_STATUS, CONTEXTS, keys, STUDY_KIND } from "@/lib/options";
import { nowISO, refresh } from "./shared";

/* ---------------- Conteúdo (Daily, Glow, agência) ---------------- */

export async function createContent(fd: FormData) {
  const { supabase, user } = await getDb();
  check(
    await supabase.from("content_items").insert({
      user_id: user.id,
      context: oneOf(fd, "context", CONTEXTS) ?? "daily",
      client: str(fd, "client", 120),
      title: required(fd, "title", 300),
      pillar: str(fd, "pillar", 80),
      format: oneOf(fd, "format", keys(CONTENT_FORMAT)),
      objective: str(fd, "objective", 200),
      publish_on: date(fd, "publish_on"),
      partner: str(fd, "partner", 120),
    }),
  );
  refresh(fd);
}

export async function updateContent(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(
    await supabase
      .from("content_items")
      .update({
        title: required(fd, "title", 300),
        client: str(fd, "client", 120),
        pillar: str(fd, "pillar", 80),
        format: oneOf(fd, "format", keys(CONTENT_FORMAT)),
        objective: str(fd, "objective", 200),
        status: oneOf(fd, "status", keys(CONTENT_STATUS)) ?? "ideia",
        publish_on: date(fd, "publish_on"),
        partner: str(fd, "partner", 120),
        script: str(fd, "script", 20000),
        caption: str(fd, "caption", 5000),
        views: int(fd, "views"),
        likes: int(fd, "likes"),
        saves: int(fd, "saves"),
        shares: int(fd, "shares"),
        learnings: str(fd, "learnings", 5000),
      })
      .eq("id", id),
  );
  refresh(fd);
}

export async function advanceContent(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  const status = oneOf(fd, "status", keys(CONTENT_STATUS));
  if (!id || !status) return;
  const order = keys(CONTENT_STATUS);
  const next = order[Math.min(order.indexOf(status) + 1, order.length - 1)];
  check(await supabase.from("content_items").update({ status: next }).eq("id", id));
  refresh();
}

export async function deleteContent(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("content_items").update({ deleted_at: nowISO() }).eq("id", id));
  refresh();
}

/* ---------------- Estudos ---------------- */

export async function createStudyLog(fd: FormData) {
  const { supabase, user } = await getDb();
  const questions = int(fd, "questions");
  const correct = int(fd, "correct");
  if (questions !== null && correct !== null && correct > questions) {
    throw new Error("Os acertos não podem passar do número de questões.");
  }
  // Revisão espaçada: sem data escolhida, sugere 1, 7 ou 15 dias conforme o desempenho.
  let next = date(fd, "next_review_on");
  if (!next && bool(fd, "auto_review")) {
    const pct = questions ? (correct ?? 0) / questions : null;
    next = addDays(todayISO(), pct === null ? 7 : pct < 0.6 ? 1 : pct < 0.8 ? 7 : 15);
  }
  check(
    await supabase.from("study_logs").insert({
      user_id: user.id,
      subject: required(fd, "subject", 120),
      topic: str(fd, "topic", 200),
      kind: oneOf(fd, "kind", keys(STUDY_KIND)) ?? "questoes",
      studied_on: date(fd, "studied_on") ?? todayISO(),
      minutes: int(fd, "minutes") || null,
      questions,
      correct,
      next_review_on: next,
      notes: str(fd, "notes", 5000),
    }),
  );
  refresh(fd);
}

export async function finishReview(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("study_logs").update({ next_review_on: null }).eq("id", id));
  refresh();
}

export async function deleteStudyLog(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("study_logs").update({ deleted_at: nowISO() }).eq("id", id));
  refresh();
}

/* ---------------- Hábitos ---------------- */

export async function createHabit(fd: FormData) {
  const { supabase, user } = await getDb();
  const target = int(fd, "target_per_week") ?? 3;
  check(
    await supabase.from("habits").insert({
      user_id: user.id,
      title: required(fd, "title", 120),
      area_id: uuid(fd, "area_id"),
      target_per_week: Math.max(1, Math.min(7, target)),
    }),
  );
  refresh(fd);
}

export async function toggleHabit(fd: FormData) {
  const { supabase, user } = await getDb();
  const habit = uuid(fd, "habit_id");
  const day = date(fd, "day");
  if (!habit || !day) return;
  const existing = check(
    await supabase.from("habit_logs").select("id").eq("habit_id", habit).eq("done_on", day),
  ) as { id: string }[];
  if (existing.length) {
    check(await supabase.from("habit_logs").delete().eq("id", existing[0].id));
  } else {
    check(await supabase.from("habit_logs").insert({ user_id: user.id, habit_id: habit, done_on: day }));
  }
  refresh();
}

export async function deleteHabit(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("habits").update({ deleted_at: nowISO(), is_active: false }).eq("id", id));
  refresh();
}

/* ---------------- Contatos / pipeline ---------------- */

export async function createContact(fd: FormData) {
  const { supabase, user } = await getDb();
  check(
    await supabase.from("contacts").insert({
      user_id: user.id,
      name: required(fd, "name", 200),
      kind: oneOf(fd, "kind", ["pessoa", "marca", "empresa"] as const) ?? "marca",
      context: oneOf(fd, "context", ["daily", "glow", "agencia", "medicina", "pessoal"] as const),
      stage: oneOf(fd, "stage", keys(CONTACT_STAGE)) ?? "prospect",
      amount: money(fd, "amount"),
      next_step: str(fd, "next_step", 300),
      instagram: str(fd, "instagram", 100),
      whatsapp: str(fd, "whatsapp", 40),
      email: str(fd, "email", 200),
      notes: str(fd, "notes", 5000),
      last_contact_at: todayISO(),
    }),
  );
  refresh(fd);
}

export async function updateContact(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(
    await supabase
      .from("contacts")
      .update({
        name: required(fd, "name", 200),
        stage: oneOf(fd, "stage", keys(CONTACT_STAGE)) ?? "prospect",
        amount: money(fd, "amount"),
        next_step: str(fd, "next_step", 300),
        instagram: str(fd, "instagram", 100),
        whatsapp: str(fd, "whatsapp", 40),
        email: str(fd, "email", 200),
        notes: str(fd, "notes", 5000),
        last_contact_at: todayISO(),
      })
      .eq("id", id),
  );
  refresh(fd);
}

export async function deleteContact(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("contacts").update({ deleted_at: nowISO() }).eq("id", id));
  refresh();
}

/* ---------------- Revisões ---------------- */

export async function saveReview(fd: FormData) {
  const { supabase, user } = await getDb();
  const kind = oneOf(fd, "kind", ["diaria", "semanal", "mensal", "anual"] as const);
  if (!kind) return;
  const answers: Record<string, string> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("q_") && typeof v === "string" && v.trim()) answers[k.slice(2)] = v.trim().slice(0, 5000);
  }
  if (Object.keys(answers).length === 0) throw new Error("Responda pelo menos uma pergunta.");
  check(
    await supabase.from("reviews").insert({
      user_id: user.id,
      kind,
      review_date: date(fd, "review_date") ?? todayISO(),
      answers,
    }),
  );
  refresh(fd);
}

export async function deleteReview(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("reviews").update({ deleted_at: nowISO() }).eq("id", id));
  refresh();
}

/* ---------------- Áreas ---------------- */

export async function updateArea(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(
    await supabase
      .from("areas")
      .update({ name: required(fd, "name", 80), icon: str(fd, "icon", 8), is_private: bool(fd, "is_private") })
      .eq("id", id),
  );
  refresh(fd);
}

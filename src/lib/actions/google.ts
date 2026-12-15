"use server";

import { redirect } from "next/navigation";
import { check, getDb } from "@/lib/db";
import { str } from "@/lib/form";
import { getConnection, pushTask, revoke } from "@/lib/google/calendar";
import { todayISO } from "@/lib/dates";
import { refresh } from "./shared";

/** Agendas mostradas no Duda OS e para onde vão os compromissos criados aqui. */
export async function saveGoogleSettings(fd: FormData) {
  const { supabase } = await getDb();
  const conn = await getConnection();
  if (!conn) return;
  const ids = fd.getAll("calendar_ids").filter((v): v is string => typeof v === "string" && v.length > 0 && v.length < 300).slice(0, 30);
  check(
    await supabase
      .from("google_connections")
      .update({
        calendar_ids: ids.length ? ids : ["primary"],
        push_calendar_id: str(fd, "push_calendar_id", 300) ?? "primary",
        push_enabled: fd.get("push_enabled") === "on",
      })
      .eq("id", conn.id),
  );
  refresh();
  redirect("/configuracoes?google=salvo#google");
}

/** Envia ao Google todos os compromissos futuros com horário que ainda não foram. */
export async function pushUpcomingTasks() {
  const { supabase } = await getDb();
  const { data } = await supabase
    .from("tasks")
    .select("id")
    .is("deleted_at", null)
    .is("calendar_event_id", null)
    .is("routine_id", null)
    .not("starts_at", "is", null)
    .gte("due_date", todayISO())
    .neq("status", "arquivada")
    .limit(100);
  for (const t of data ?? []) await pushTask(t.id);
  refresh();
  redirect(`/configuracoes?google=enviados&n=${data?.length ?? 0}#google`);
}

export async function disconnectGoogle() {
  const { supabase } = await getDb();
  const conn = await getConnection();
  if (conn) {
    await revoke(conn.refresh_token);
    check(await supabase.from("google_connections").delete().eq("id", conn.id));
  }
  refresh();
  redirect("/configuracoes?google=desconectado#google");
}

"use server";

import { check, getDb } from "@/lib/db";
import { date, oneOf, required, str, uuid } from "@/lib/form";
import { keys, LIBRARY_KIND, LIBRARY_STATUS } from "@/lib/options";
import { nowISO, refresh } from "./shared";

function cleanUrl(v: string | null) {
  if (!v) return null;
  const u = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    return new URL(u).toString();
  } catch {
    throw new Error("O link não parece válido.");
  }
}

export async function createLibraryItem(fd: FormData) {
  const { supabase, user } = await getDb();
  check(
    await supabase.from("library_items").insert({
      user_id: user.id,
      title: required(fd, "title", 300),
      kind: oneOf(fd, "kind", keys(LIBRARY_KIND)) ?? "nota",
      body: str(fd, "body", 50000),
      url: cleanUrl(str(fd, "url", 2000)),
      status: oneOf(fd, "status", keys(LIBRARY_STATUS)),
      due_date: date(fd, "due_date"),
      area_id: uuid(fd, "area_id"),
    }),
  );
  refresh(fd);
}

export async function updateLibraryItem(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(
    await supabase
      .from("library_items")
      .update({
        title: required(fd, "title", 300),
        kind: oneOf(fd, "kind", keys(LIBRARY_KIND)) ?? "nota",
        body: str(fd, "body", 50000),
        url: cleanUrl(str(fd, "url", 2000)),
        status: oneOf(fd, "status", keys(LIBRARY_STATUS)),
        due_date: date(fd, "due_date"),
        area_id: uuid(fd, "area_id"),
      })
      .eq("id", id),
  );
  refresh(fd);
}

export async function setLibraryStatus(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("library_items").update({ status: oneOf(fd, "status", keys(LIBRARY_STATUS)) }).eq("id", id));
  refresh();
}

export async function deleteLibraryItem(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("library_items").update({ deleted_at: nowISO() }).eq("id", id));
  refresh(fd);
}

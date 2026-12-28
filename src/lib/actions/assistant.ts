"use server";

import { check, getDb } from "@/lib/db";
import { refresh } from "./shared";

export type AssistantKeyState = { key?: string; error?: string };

/** Cria (ou troca) a chave do Muse. Ela é devolvida só agora; o banco guarda apenas o hash. */
export async function createAssistantKey(_prev: AssistantKeyState, fd: FormData): Promise<AssistantKeyState> {
  const { supabase, user } = await getDb();
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const key = `duda_${Buffer.from(bytes).toString("base64url")}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  const { error } = await supabase.from("assistant_keys").upsert(
    {
      user_id: user.id,
      key_hash: Buffer.from(digest).toString("hex"),
      include_private: fd.get("include_private") === "on",
      last_used_at: null,
      created_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) {
    console.error("[muse] criar chave", error.message);
    return { error: "Não consegui criar a chave agora. Tente de novo em instantes." };
  }
  refresh();
  return { key };
}

export async function removeAssistantKey() {
  const { supabase, user } = await getDb();
  check(await supabase.from("assistant_keys").delete().eq("user_id", user.id));
  refresh();
}

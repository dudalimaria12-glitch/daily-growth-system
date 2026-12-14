"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function changePassword(fd: FormData) {
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  const back = String(fd.get("back") ?? "/configuracoes") === "/hoje" ? "/hoje" : "/configuracoes";
  if (password.length < 8) redirect(`${back}?senha=curta`);
  if (password !== confirm) redirect(`${back}?senha=diferente`);
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect(`${back}?senha=erro&detalhe=${encodeURIComponent(error.message.slice(0, 200))}`);
  redirect(`${back}?senha=ok`);
}

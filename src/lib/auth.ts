import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string | null;
  name: string;
  avatarUrl: string | null;
  /** Metadados livres da conta (ex.: perfil financeiro). */
  metadata: Record<string, unknown>;
};

/** Usuária logada (verificada no servidor). Redireciona para /login se não houver. */
export const requireUser = cache(async (): Promise<CurrentUser> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");

  const meta = data.user.user_metadata ?? {};
  const fullName: string = meta.full_name ?? meta.name ?? data.user.email ?? "";
  return {
    id: data.user.id,
    email: data.user.email ?? null,
    name: fullName.split(" ")[0] || "você",
    avatarUrl: meta.avatar_url ?? meta.picture ?? null,
    metadata: meta,
  };
});

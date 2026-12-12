import "server-only";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Cliente do banco + usuária validada. O RLS garante que só os dados dela aparecem. */
export async function getDb() {
  const user = await requireUser();
  const supabase = await createClient();
  return { supabase, user };
}

/** Lança um erro legível quando o banco recusa algo. */
export function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

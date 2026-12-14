import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Area = {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  position: number;
  is_private: boolean;
  template: string | null;
};

/** Áreas da vida da usuária logada (a segurança por linha garante o filtro). */
export async function listAreas(): Promise<{ areas: Area[]; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("areas")
    .select("id, name, icon, color, position, is_private, template")
    .is("archived_at", null)
    .is("deleted_at", null)
    .order("position");
  return { areas: (data as Area[] | null) ?? [], error: error?.message ?? null };
}

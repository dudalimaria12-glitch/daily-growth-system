import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/dates";

const TABLES = [
  "areas",
  "goals",
  "projects",
  "tasks",
  "inbox_items",
  "routines",
  "reviews",
  "contacts",
  "transactions",
  "budgets",
  "library_items",
  "content_items",
  "study_logs",
  "habits",
  "habit_logs",
  "tags",
  "taggings",
  "links",
];

/** Exporta todos os dados da usuária em um arquivo JSON (backup manual). */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.redirect(new URL("/login", request.url));
  const out: Record<string, unknown> = { exportado_em: new Date().toISOString(), conta: auth.user.email };
  for (const t of TABLES) {
    const { data, error } = await supabase.from(t).select("*").limit(10000);
    out[t] = error ? { erro: error.message } : data;
  }
  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="duda-os-backup-${todayISO()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

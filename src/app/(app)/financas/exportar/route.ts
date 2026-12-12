import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidMonth, monthInfo, todayISO } from "@/lib/dates";
import { LEDGERS } from "@/lib/options";

function csvCell(v: unknown) {
  const s = v === null || v === undefined ? "" : String(v);
  // Evita que planilhas interpretem o texto como fórmula.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.redirect(new URL("/login", request.url));
  const sp = request.nextUrl.searchParams;
  const ledger = sp.get("livro") ?? "pessoal";
  if (!(ledger in LEDGERS)) return new NextResponse("Livro inválido", { status: 400 });
  const mes = sp.get("mes");
  const ym = isValidMonth(mes) ? mes : todayISO().slice(0, 7);
  const { first, last } = monthInfo(ym);
  const { data, error } = await supabase
    .from("transactions")
    .select("occurred_on, kind, amount, category, description, method, status, is_recurring")
    .eq("ledger", ledger)
    .is("deleted_at", null)
    .gte("occurred_on", first)
    .lte("occurred_on", last)
    .order("occurred_on");
  if (error) return new NextResponse(error.message, { status: 500 });
  const header = ["data", "tipo", "valor", "categoria", "descricao", "meio", "situacao", "recorrente"];
  const lines = (data ?? []).map((r) =>
    [r.occurred_on, r.kind, String(r.amount).replace(".", ","), r.category, r.description, r.method, r.status, r.is_recurring ? "sim" : "não"]
      .map(csvCell)
      .join(";"),
  );
  const body = "﻿" + [header.join(";"), ...lines].join("\r\n");
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="financas-${ledger}-${ym}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

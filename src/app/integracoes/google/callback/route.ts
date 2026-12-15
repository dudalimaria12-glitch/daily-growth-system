import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { exchangeCode } from "@/lib/google/calendar";
import { googleRedirectUri, siteOrigin } from "@/lib/google/origin";
import { createClient } from "@/lib/supabase/server";

/** Volta do Google: troca o código pelos tokens e guarda a conexão. */
export async function GET(request: NextRequest) {
  const user = await requireUser();
  const origin = await siteOrigin();
  const back = (status: string, detail?: string) => {
    const url = new URL("/configuracoes", origin);
    url.searchParams.set("google", status);
    if (detail) url.searchParams.set("detalhe", detail.slice(0, 200));
    url.hash = "google";
    return NextResponse.redirect(url);
  };

  const sp = request.nextUrl.searchParams;
  if (sp.get("error")) return back("erro", sp.get("error") === "access_denied" ? "Você não autorizou o acesso." : sp.get("error")!);
  const store = await cookies();
  const expected = store.get("g_oauth_state")?.value;
  store.delete({ name: "g_oauth_state", path: "/integracoes/google" });
  const code = sp.get("code");
  if (!code || !expected || sp.get("state") !== expected) return back("erro", "O retorno do Google não confere. Tente de novo.");
  if (!(sp.get("scope") ?? "").includes("auth/calendar")) return back("erro", "Marque a permissão do Google Agenda na tela do Google.");

  try {
    const t = await exchangeCode(code, await googleRedirectUri());
    const supabase = await createClient();
    const { data: existing } = await supabase.from("google_connections").select("id, refresh_token").maybeSingle();
    const refresh = t.refresh_token ?? existing?.refresh_token;
    if (!refresh) return back("erro", "O Google não mandou a autorização permanente. Tente conectar de novo.");
    const row = {
      user_id: user.id,
      google_email: t.email,
      refresh_token: refresh,
      access_token: t.access_token,
      access_expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(),
      deleted_at: null,
    };
    const { error } = existing
      ? await supabase.from("google_connections").update(row).eq("id", existing.id)
      : await supabase.from("google_connections").insert(row);
    if (error) return back("erro", error.message);
    return back("ok");
  } catch (e) {
    return back("erro", e instanceof Error ? e.message : "Falha ao conectar.");
  }
}

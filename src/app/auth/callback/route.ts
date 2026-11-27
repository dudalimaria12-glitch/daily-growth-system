import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

function loginWithError(origin: string, detail: string | null) {
  const url = new URL("/login", origin);
  url.searchParams.set("erro", "callback");
  if (detail) url.searchParams.set("detalhe", detail.slice(0, 300));
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/hoje";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/hoje";

  // O Supabase ou o Google podem devolver o motivo da falha na própria URL.
  const providerError =
    searchParams.get("error_description") ?? searchParams.get("error");
  if (providerError) {
    console.error("[auth/callback] erro do provedor:", providerError);
    return loginWithError(origin, providerError);
  }

  if (!code) return loginWithError(origin, "O retorno do login veio sem código.");

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("[auth/callback] falha ao criar a sessão:", error.message);
    return loginWithError(origin, error.message);
  }

  return NextResponse.redirect(`${origin}${next}`);
}

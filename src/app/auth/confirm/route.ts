import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Confirmação de e-mail / recuperação de senha por token_hash (modelos de e-mail personalizados). */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextParam = searchParams.get("next") ?? (type === "recovery" ? "/configuracoes?recuperar=1" : "/hoje");
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/hoje";

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    return NextResponse.redirect(`${origin}/login?erro=senha&detalhe=${encodeURIComponent("Link inválido ou expirado. Peça um novo.")}`);
  }
  return NextResponse.redirect(`${origin}/login?erro=senha&detalhe=${encodeURIComponent("Link incompleto.")}`);
}

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { authUrl, googleEnv } from "@/lib/google/calendar";
import { googleRedirectUri } from "@/lib/google/origin";

/** Leva a usuária para a tela de permissão do Google. */
export async function GET() {
  await requireUser();
  if (!googleEnv()) return NextResponse.redirect(new URL("/configuracoes?google=sem-config", await googleRedirectUri()));
  const state = crypto.randomUUID();
  const store = await cookies();
  store.set("g_oauth_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/integracoes/google", maxAge: 600 });
  return NextResponse.redirect(authUrl(await googleRedirectUri(), state));
}

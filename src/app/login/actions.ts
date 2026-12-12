"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function safeNext(next: FormDataEntryValue | null) {
  const value = typeof next === "string" ? next : "";
  return value.startsWith("/") && !value.startsWith("//") ? value : "/hoje";
}

async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  // A Cloudflare nem sempre manda x-forwarded-proto: fora do computador local,
  // o endereço é sempre https.
  const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const proto = h.get("x-forwarded-proto") ?? (isLocal ? "http" : "https");
  return process.env.NEXT_PUBLIC_SITE_URL?.trim() || `${proto}://${host}`;
}

function back(path: string, params: Record<string, string>) {
  return `${path}?${new URLSearchParams(params).toString()}`;
}

const AUTH_ERRORS: Record<string, string> = {
  "Invalid login credentials": "E-mail ou senha incorretos.",
  "Email not confirmed": "Confirme seu e-mail pelo link que enviamos antes de entrar.",
  "User already registered": "Este e-mail já tem conta. Entre ou recupere a senha.",
  "Password should be at least 6 characters.": "A senha precisa ter pelo menos 8 caracteres.",
  "Signups not allowed for this instance": "Novos cadastros estão desligados no momento.",
};

function translate(message: string) {
  if (/rate limit/i.test(message)) return "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.";
  return AUTH_ERRORS[message] ?? message;
}

export async function signInWithGoogle(formData: FormData) {
  const supabase = await createClient();
  const origin = await siteOrigin();
  const next = safeNext(formData.get("next"));

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { prompt: "select_account" },
    },
  });

  if (error || !data.url) redirect("/login?erro=google");
  redirect(data.url);
}

export async function signInWithPassword(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));
  if (!email || !password) redirect(back("/login", { erro: "senha", detalhe: "Informe e-mail e senha.", email }));

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect(back("/login", { erro: "senha", detalhe: translate(error.message), email }));
  redirect(next);
}

export async function signUp(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim().slice(0, 100);
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const keep = { nome: name, email };
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) redirect(back("/cadastro", { ...keep, erro: "Informe um e-mail válido." }));
  if (password.length < 8) redirect(back("/cadastro", { ...keep, erro: "A senha precisa ter pelo menos 8 caracteres." }));
  if (password !== confirm) redirect(back("/cadastro", { ...keep, erro: "As duas senhas não são iguais." }));

  const supabase = await createClient();
  const origin = await siteOrigin();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/hoje`,
      data: { full_name: name || undefined },
    },
  });
  if (error) redirect(back("/cadastro", { ...keep, erro: translate(error.message) }));

  // E-mail já cadastrado (por exemplo, com o Google): o Supabase devolve um usuário sem identidades.
  if (data.user && (data.user.identities?.length ?? 0) === 0) {
    redirect(
      back("/login", {
        erro: "senha",
        detalhe: "Este e-mail já tem conta. Entre com o Google (ou recupere a senha) e defina uma senha em Configurações.",
        email,
      }),
    );
  }
  if (data.session) redirect("/hoje");
  redirect(back("/login", { aviso: "confirme", email }));
}

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) redirect(back("/recuperar-senha", { erro: "Informe seu e-mail." }));
  const supabase = await createClient();
  const origin = await siteOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/configuracoes?recuperar=1")}`,
  });
  if (error) redirect(back("/recuperar-senha", { erro: translate(error.message), email }));
  redirect(back("/recuperar-senha", { enviado: "1", email }));
}

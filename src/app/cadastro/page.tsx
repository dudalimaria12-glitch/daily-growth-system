import type { Metadata } from "next";
import Link from "next/link";
import { AuthAlert, AuthShell, authButton, authInput } from "@/components/auth/auth-shell";
import { SubmitButton } from "@/components/submit-button";
import { labelCls } from "@/components/ui";
import { signUp } from "../login/actions";

export const metadata: Metadata = { title: "Criar conta" };

export default async function CadastroPage({ searchParams }: PageProps<"/cadastro">) {
  const sp = await searchParams;
  const erro = typeof sp.erro === "string" ? sp.erro.slice(0, 300) : null;
  const nome = typeof sp.nome === "string" ? sp.nome.slice(0, 100) : "";
  const email = typeof sp.email === "string" ? sp.email.slice(0, 200) : "";

  return (
    <AuthShell subtitle="Criar sua conta">
      {erro && <AuthAlert>{erro}</AuthAlert>}
      <form action={signUp} className="grid gap-3">
        <label className={labelCls}>
          Nome
          <input name="name" autoComplete="given-name" defaultValue={nome} className={authInput} />
        </label>
        <label className={labelCls}>
          E-mail
          <input type="email" name="email" required autoComplete="email" defaultValue={email} className={authInput} />
        </label>
        <label className={labelCls}>
          Senha (mínimo 8 caracteres)
          <input type="password" name="password" required minLength={8} autoComplete="new-password" className={authInput} />
        </label>
        <label className={labelCls}>
          Repita a senha
          <input type="password" name="confirm" required minLength={8} autoComplete="new-password" className={authInput} />
        </label>
        <SubmitButton className={authButton} pendingText="Criando…">
          Criar conta
        </SubmitButton>
      </form>
      <p className="mt-5 text-center text-sm text-muted">
        Já tem conta?{" "}
        <Link href="/login" className="inline-flex min-h-11 items-center font-semibold text-brand underline-offset-4 hover:underline">
          Entrar
        </Link>
      </p>
    </AuthShell>
  );
}

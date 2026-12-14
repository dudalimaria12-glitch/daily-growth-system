import type { Metadata } from "next";
import Link from "next/link";
import { AuthAlert, AuthShell, authButton, authInput } from "@/components/auth/auth-shell";
import { SubmitButton } from "@/components/submit-button";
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
        <label className="grid gap-1 text-xs font-medium text-muted">
          Nome
          <input name="name" autoComplete="given-name" defaultValue={nome} className={authInput} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-muted">
          E-mail
          <input type="email" name="email" required autoComplete="email" defaultValue={email} className={authInput} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-muted">
          Senha (mínimo 8 caracteres)
          <input type="password" name="password" required minLength={8} autoComplete="new-password" className={authInput} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-muted">
          Repita a senha
          <input type="password" name="confirm" required minLength={8} autoComplete="new-password" className={authInput} />
        </label>
        <SubmitButton className={authButton} pendingText="Criando…">
          Criar conta
        </SubmitButton>
      </form>
      <p className="mt-5 text-center text-sm text-muted">
        Já tem conta?{" "}
        <Link href="/login" className="font-medium text-brand">
          Entrar
        </Link>
      </p>
    </AuthShell>
  );
}

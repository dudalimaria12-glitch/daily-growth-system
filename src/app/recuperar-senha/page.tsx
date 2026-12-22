import type { Metadata } from "next";
import Link from "next/link";
import { AuthAlert, AuthShell, authButton, authInput } from "@/components/auth/auth-shell";
import { SubmitButton } from "@/components/submit-button";
import { labelCls } from "@/components/ui";
import { requestPasswordReset } from "../login/actions";

export const metadata: Metadata = { title: "Recuperar senha" };

export default async function RecuperarSenhaPage({ searchParams }: PageProps<"/recuperar-senha">) {
  const sp = await searchParams;
  const erro = typeof sp.erro === "string" ? sp.erro.slice(0, 300) : null;
  const email = typeof sp.email === "string" ? sp.email.slice(0, 200) : "";
  const sent = sp.enviado === "1";

  return (
    <AuthShell subtitle="Recuperar senha">
      {erro && <AuthAlert>{erro}</AuthAlert>}
      {sent ? (
        <AuthAlert tone="ok">
          Se existir uma conta com <strong>{email}</strong>, enviamos um link para criar uma nova senha. Abra o e-mail neste mesmo aparelho.
        </AuthAlert>
      ) : (
        <form action={requestPasswordReset} className="grid gap-3">
          <label className={labelCls}>
            E-mail da conta
            <input type="email" name="email" required autoComplete="email" defaultValue={email} className={authInput} />
          </label>
          <SubmitButton className={authButton} pendingText="Enviando…">
            Enviar link
          </SubmitButton>
        </form>
      )}
      <p className="mt-5 text-center text-sm">
        <Link href="/login" className="inline-flex min-h-11 items-center font-semibold text-brand underline-offset-4 hover:underline">
          Voltar para o login
        </Link>
      </p>
    </AuthShell>
  );
}

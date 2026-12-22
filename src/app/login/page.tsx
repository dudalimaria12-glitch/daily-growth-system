import type { Metadata } from "next";
import Link from "next/link";
import { AuthAlert, AuthShell, authButton, authInput } from "@/components/auth/auth-shell";
import { SubmitButton } from "@/components/submit-button";
import { btnGhostCls, labelCls } from "@/components/ui";
import { signInWithGoogle, signInWithPassword } from "./actions";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/hoje";
  const erro = typeof params.erro === "string" ? params.erro : null;
  const detail = typeof params.detalhe === "string" ? params.detalhe.slice(0, 300) : null;
  const email = typeof params.email === "string" ? params.email.slice(0, 200) : "";
  const aviso = params.aviso === "confirme";

  return (
    <AuthShell>
      {aviso && (
        <AuthAlert tone="ok">
          Conta criada! Enviamos um link de confirmação para <strong>{email}</strong>. Abra o e-mail neste mesmo aparelho para ativar a conta.
        </AuthAlert>
      )}
      {erro && (
        <AuthAlert>
          {erro === "senha" ? detail ?? "Não foi possível entrar." : "Não foi possível entrar com o Google. Tente de novo."}
          {erro !== "senha" && detail && <span className="mt-1 block break-words text-xs opacity-80">Motivo: {detail}</span>}
        </AuthAlert>
      )}

      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <SubmitButton className={`${btnGhostCls} w-full gap-3`} pendingText="Abrindo o Google…">
          <GoogleMark />
          Entrar com Google
        </SubmitButton>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> ou com e-mail <span className="h-px flex-1 bg-line" />
      </div>

      <form action={signInWithPassword} className="grid gap-3">
        <input type="hidden" name="next" value={next} />
        <label className={labelCls}>
          E-mail
          <input type="email" name="email" required autoComplete="email" defaultValue={email} className={authInput} />
        </label>
        <label className={labelCls}>
          Senha
          <input type="password" name="password" required autoComplete="current-password" className={authInput} />
        </label>
        <SubmitButton className={authButton} pendingText="Entrando…">
          Entrar
        </SubmitButton>
      </form>

      <div className="mt-5 flex justify-between text-sm">
        <Link href="/cadastro" className="inline-flex min-h-11 items-center font-semibold text-brand underline-offset-4 hover:underline">
          Criar conta
        </Link>
        <Link href="/recuperar-senha" className="inline-flex min-h-11 items-center font-semibold text-brand underline-offset-4 hover:underline">
          Esqueci a senha
        </Link>
      </div>
    </AuthShell>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden width="18" height="18" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

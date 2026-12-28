import type { Metadata } from "next";
import { GoogleSettings } from "@/components/google-settings";
import { MuseSettings } from "@/components/muse-settings";
import { PageHeader } from "@/components/page-header";
import { SubmitButton } from "@/components/submit-button";
import { btnCls, btnGhostCls, Card, Field, inputCls } from "@/components/ui";
import { UserMenu } from "@/components/user-menu";
import { changePassword } from "@/lib/actions/account";
import { requireUser } from "@/lib/auth";
import { TIMEZONE } from "@/lib/dates";

export const metadata: Metadata = { title: "Configurações" };

const PASSWORD_MSG: Record<string, [string, boolean]> = {
  ok: ["Senha salva. Agora você também pode entrar com e-mail e senha.", true],
  curta: ["A senha precisa ter pelo menos 8 caracteres.", false],
  diferente: ["As duas senhas não são iguais.", false],
  erro: ["Não foi possível salvar a senha.", false],
};

export default async function ConfiguracoesPage({ searchParams }: PageProps<"/configuracoes">) {
  const user = await requireUser();
  const sp = await searchParams;
  const msg = typeof sp.senha === "string" ? PASSWORD_MSG[sp.senha] : undefined;
  const detail = typeof sp.detalhe === "string" ? sp.detalhe.slice(0, 200) : null;

  return (
    <>
      <PageHeader title="Configurações" />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Section title="Conta">
          <UserMenu user={user} />
        </Section>
        <Section title="Senha do Duda OS">
          <p className="mb-3 text-sm text-muted">
            Defina ou troque a senha para entrar com e-mail e senha (além do Google, se você usa).
          </p>
          {sp.recuperar === "1" && !msg && (
            <p role="status" className="mb-3 rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand">
              Você entrou pelo link de recuperação. Crie sua nova senha abaixo.
            </p>
          )}
          {msg && (
            <p role="status" className={`mb-3 rounded-xl px-3 py-2 text-sm ${msg[1] ? "bg-brand-soft text-brand" : "bg-danger-soft text-danger"}`}>
              {msg[0]}
              {detail && !sp.google && <span className="block text-xs">{detail}</span>}
            </p>
          )}
          <form action={changePassword} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Nova senha">
              <input type="password" name="password" minLength={8} required autoComplete="new-password" className={inputCls} />
            </Field>
            <Field label="Repita a senha">
              <input type="password" name="confirm" minLength={8} required autoComplete="new-password" className={inputCls} />
            </Field>
            <SubmitButton className={btnCls}>Salvar senha</SubmitButton>
          </form>
        </Section>
        <Section title="Fuso horário">
          <p className="text-sm">{TIMEZONE.replace("_", " ")}</p>
        </Section>
        <div id="google" className="scroll-mt-20">
          <Section title="Google Agenda">
            <GoogleSettings
              status={typeof sp.google === "string" ? sp.google : undefined}
              detail={typeof sp.google === "string" ? detail : null}
              sent={typeof sp.n === "string" ? sp.n : undefined}
            />
          </Section>
        </div>
        <div id="muse" className="scroll-mt-20">
          <Section title="Muse">
            <MuseSettings />
          </Section>
        </div>
        <Section title="Exportar e backup">
          <p className="mb-3 text-sm text-muted">Baixe todos os seus dados (tarefas, projetos, metas, finanças, biblioteca…) em um arquivo JSON.</p>
          <a href="/configuracoes/exportar" className={btnGhostCls}>
            Exportar tudo (JSON)
          </a>
        </Section>
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <Card title={title}>{children}</Card>;
}

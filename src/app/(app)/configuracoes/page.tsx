import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { UserMenu } from "@/components/user-menu";
import { requireUser } from "@/lib/auth";
import { TIMEZONE } from "@/lib/dates";

export const metadata: Metadata = { title: "Configurações" };

export default async function ConfiguracoesPage() {
  const user = await requireUser();

  return (
    <>
      <PageHeader title="Configurações" />
      <div className="grid gap-4">
        <Section title="Conta">
          <UserMenu user={user} />
        </Section>
        <Section title="Fuso horário">
          <p className="text-sm">{TIMEZONE.replace("_", " ")}</p>
        </Section>
        <Section title="Google Calendar">
          <p className="text-sm text-muted">
            A conexão com a agenda chega na Etapa 3. Ela vai pedir sua autorização
            explícita e pode ser desligada a qualquer momento aqui.
          </p>
        </Section>
        <Section title="Exportar e backup">
          <p className="text-sm text-muted">
            O botão “Exportar tudo” (JSON e CSV) chega na Etapa 2 e o backup diário
            automático na Etapa 4.
          </p>
        </Section>
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <h2 className="mb-3 text-sm font-medium text-muted">{title}</h2>
      {children}
    </section>
  );
}

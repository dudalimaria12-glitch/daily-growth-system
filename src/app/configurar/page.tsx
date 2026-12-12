import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Configuração pendente" };

export default function ConfigurarPage() {
  if (isSupabaseConfigured()) redirect("/hoje");

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 px-4 py-10">
      <h1 className="text-2xl font-semibold">Falta ligar o banco de dados</h1>
      <p className="text-muted">
        O app está rodando, mas ainda não sabe qual projeto do Supabase usar (a variável
        está vazia ou com um endereço inválido). A URL deve ser como{" "}
        <code>https://SEU-PROJETO.supabase.co</code>. Preencha
        estas variáveis de ambiente (na Cloudflare ou no arquivo <code>.env.local</code>):
      </p>
      <ul className="list-disc space-y-1 pl-5 font-mono text-sm">
        <li>NEXT_PUBLIC_SUPABASE_URL</li>
        <li>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</li>
      </ul>
      <p className="text-muted">
        O passo a passo completo está em <code>docs/configuracao.md</code> no repositório.
      </p>
    </main>
  );
}

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { shortDate, dateOf, timeOf } from "@/lib/dates";
import { MuseKeyForm } from "./muse-key-form";

type Row = { include_private: boolean; last_used_at: string | null };

/** Cartão "Muse" das Configurações: chave de acesso e passo a passo. */
export async function MuseSettings() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("assistant_keys").select("include_private, last_used_at").is("deleted_at", null).maybeSingle();
  if (error) {
    console.error("[muse] ler chave", error.message);
    return <p className="text-sm text-muted">Não consegui ver a conexão com o Muse agora. Recarregue a página em instantes.</p>;
  }
  const row = data as Row | null;
  const host = (await headers()).get("host") ?? "";
  const url = `${host.startsWith("localhost") ? "http" : "https"}://${host}/api/muse`;

  return (
    <>
      <p className="mb-3 max-w-[58ch] text-sm text-pretty text-muted">
        Peça ao Muse para anotar, consultar, remarcar e concluir seus afazeres. Ele não vê suas finanças nem outras partes do
        app, e não consegue apagar nada.
      </p>
      {row && (
        <p className="mb-3 text-sm">
          <strong>Chave ativa.</strong>{" "}
          {row.last_used_at
            ? `Último acesso do Muse: ${shortDate(dateOf(row.last_used_at))}, ${timeOf(row.last_used_at)}.`
            : "O Muse ainda não usou esta chave."}
        </p>
      )}
      <MuseKeyForm url={url} active={Boolean(row)} includePrivate={row?.include_private ?? false} />
    </>
  );
}

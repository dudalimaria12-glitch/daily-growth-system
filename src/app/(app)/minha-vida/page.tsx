import type { Metadata } from "next";
import { Compass, Lock } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { listAreas } from "@/lib/data/areas";

export const metadata: Metadata = { title: "Minha vida" };

export default async function MinhaVidaPage() {
  const { areas, error } = await listAreas();

  return (
    <>
      <PageHeader
        title="Minha vida"
        subtitle="Áreas são responsabilidades contínuas. Metas, projetos e tarefas vão morar dentro delas."
      />

      {error ? (
        <EmptyState icon={Compass} title="Não consegui carregar suas áreas">
          O banco respondeu com um erro. Confira se a migração do banco foi aplicada
          (docs/configuracao.md, passo 2).
        </EmptyState>
      ) : areas.length === 0 ? (
        <EmptyState icon={Compass} title="Nenhuma área cadastrada">
          As áreas padrão são criadas no seu primeiro login. Se esta lista está vazia,
          a migração do banco ainda não foi aplicada.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {areas.map((area) => (
            <li
              key={area.id}
              className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4"
            >
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-xl text-lg"
                style={{ backgroundColor: `${area.color ?? "#7e345c"}22` }}
              >
                {area.icon ?? "•"}
              </span>
              <p className="min-w-0 flex-1 font-medium">{area.name}</p>
              {area.is_private && (
                <Lock aria-label="Área privada" size={16} className="text-muted" />
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

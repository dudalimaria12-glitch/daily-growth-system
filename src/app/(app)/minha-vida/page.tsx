import type { Metadata } from "next";
import Link from "next/link";
import { Compass, Lock } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { listAreas } from "@/lib/data/areas";
import { getDb } from "@/lib/db";

export const metadata: Metadata = { title: "Minha vida" };

export default async function MinhaVidaPage() {
  const { areas, error } = await listAreas();
  const { supabase } = await getDb();
  const [tasks, projects, goals] = await Promise.all([
    supabase.from("tasks").select("area_id").is("deleted_at", null).not("status", "in", "(concluida,arquivada)"),
    supabase.from("projects").select("area_id").is("deleted_at", null).in("status", ["planejado", "ativo"]),
    supabase.from("goals").select("area_id").is("deleted_at", null).eq("status", "ativa"),
  ]);
  const count = (rows: { area_id: string | null }[] | null, id: string) => (rows ?? []).filter((r) => r.area_id === id).length;

  return (
    <>
      <PageHeader
        title="Minha vida"
        subtitle="Áreas são responsabilidades contínuas. Toque numa área para ver as ferramentas dela."
      />

      {error ? (
        <EmptyState icon={Compass} title="Não consegui carregar suas áreas">
          O banco respondeu com um erro: {error}
        </EmptyState>
      ) : areas.length === 0 ? (
        <EmptyState icon={Compass} title="Nenhuma área cadastrada">
          As áreas padrão são criadas no seu primeiro login.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {areas.map((area) => {
            const t = count(tasks.data, area.id);
            const p = count(projects.data, area.id);
            const g = count(goals.data, area.id);
            return (
              <li key={area.id}>
                <Link
                  href={`/minha-vida/${area.id}`}
                  className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:border-brand"
                >
                  <span
                    aria-hidden
                    className="grid size-10 shrink-0 place-items-center rounded-xl text-lg"
                    style={{ backgroundColor: `${area.color ?? "#7e345c"}22` }}
                  >
                    {area.icon ?? "•"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{area.name}</p>
                    <p className="text-xs text-muted">
                      {t} tarefas · {p} projetos · {g} metas
                    </p>
                  </div>
                  {area.is_private && <Lock aria-label="Área privada" size={16} className="text-muted" />}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

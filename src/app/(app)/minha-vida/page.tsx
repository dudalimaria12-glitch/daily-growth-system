import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Compass, Lock } from "lucide-react";
import { AreaIcon } from "@/components/area-icon";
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
        subtitle="Cada área é uma responsabilidade contínua, com as ferramentas certas para ela."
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
        <ul className="grid gap-px overflow-hidden rounded-3xl bg-line lg:grid-cols-2">
          {areas.map((area) => {
            const t = count(tasks.data, area.id);
            const p = count(projects.data, area.id);
            const g = count(goals.data, area.id);
            const summary = [
              t && `${t} ${t === 1 ? "tarefa" : "tarefas"}`,
              p && `${p} ${p === 1 ? "projeto" : "projetos"}`,
              g && `${g} ${g === 1 ? "meta" : "metas"}`,
            ].filter(Boolean);
            return (
              <li key={area.id} className="min-w-0 bg-surface lg:last:odd:col-span-2">
                <Link
                  href={`/minha-vida/${area.id}`}
                  className="flex min-h-18 items-center gap-3.5 px-4 py-3 transition-colors -outline-offset-2 hover:bg-brand-soft sm:px-5"
                >
                  <AreaIcon template={area.template} icon={area.icon} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold tracking-tight">{area.name}</p>
                    <p className="text-sm text-muted">{summary.length ? summary.join(" · ") : "Nada em aberto"}</p>
                  </div>
                  {area.is_private && <Lock aria-label="Área privada" size={16} className="shrink-0 text-muted" />}
                  <ChevronRight aria-hidden size={18} className="shrink-0 text-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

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
        eyebrow="Áreas"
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
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {areas.map((area) => {
            const t = count(tasks.data, area.id);
            const p = count(projects.data, area.id);
            const g = count(goals.data, area.id);
            return (
              <li key={area.id}>
                <Link
                  href={`/minha-vida/${area.id}`}
                  className="group relative flex h-full items-center gap-3 overflow-hidden rounded-3xl border border-line bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand/40"
                >
                  <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: area.color ?? "#8c2f5a" }} />
                  <span
                    aria-hidden
                    className="grid size-12 shrink-0 place-items-center rounded-2xl text-xl"
                    style={{ backgroundColor: `${area.color ?? "#8c2f5a"}1f` }}
                  >
                    {area.icon ?? "•"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold tracking-tight">{area.name}</p>
                    <p className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-muted">
                      <span className="rounded-full bg-surface-2 px-2 py-0.5">{t} tarefas</span>
                      <span className="rounded-full bg-surface-2 px-2 py-0.5">{p} projetos</span>
                      <span className="rounded-full bg-surface-2 px-2 py-0.5">{g} metas</span>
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

import type { Metadata } from "next";
import { AreaIcon } from "@/components/area-icon";
import { EmptyState } from "@/components/empty-state";
import { IdeaRecorder, type RecorderCopy } from "@/components/idea-recorder";
import { PageHeader } from "@/components/page-header";
import { QuickTaskForm, TaskList } from "@/components/tasks";
import { Card, Tabs } from "@/components/ui";
import { listPickers, TASK_COLS, type Task } from "@/lib/data/common";
import { addDays, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";

export const metadata: Metadata = { title: "Afazeres" };

const COPY: RecorderCopy = {
  base: "/afazeres",
  one: "1 afazer na lista",
  many: "afazeres na lista",
  idleTitle: "Toque e fale o que precisa fazer",
  idleHint: "Pode despejar tudo de uma vez: eu separo cada tarefa, coloco na área certa e marco data se você falar.",
  record: "Gravar afazeres",
  placeholder: "Ex.: amanhã ligar pro dentista, pagar o DAS até sexta, comprar presente da Ana…",
  fileName: "afazeres",
};

const VIEWS = {
  todos: "Todos",
  hoje: "Hoje e atrasados",
  proximos: "Próximos",
  sem_data: "Sem data",
  feitos: "Feitos",
} as const;
type View = keyof typeof VIEWS;

export default async function AfazeresPage({ searchParams }: PageProps<"/afazeres">) {
  const sp = await searchParams;
  const view: View = typeof sp.ver === "string" && sp.ver in VIEWS ? (sp.ver as View) : "todos";
  const autoStart = sp.gravar === "1";
  const today = todayISO();

  const { supabase } = await getDb();
  let query = supabase.from("tasks").select(TASK_COLS).is("deleted_at", null);
  if (view === "feitos") {
    query = query
      .eq("status", "concluida")
      .gte("completed_at", `${addDays(today, -14)}T00:00:00-03:00`)
      .order("completed_at", { ascending: false });
  } else {
    query = query.not("status", "in", "(concluida,arquivada)");
    if (view === "hoje") query = query.lte("due_date", today);
    if (view === "proximos") query = query.gt("due_date", today);
    if (view === "sem_data") query = query.is("due_date", null);
    query = query
      .order("priority")
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("starts_at", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });
  }

  const [list, pickers] = await Promise.all([query.limit(400), listPickers()]);
  const tasks = (list.data ?? []) as Task[];

  // Agrupa por área ("Geral" para o que não tem área).
  const areaIds = new Set(pickers.areas.map((a) => a.id));
  const groups = new Map<string, Task[]>();
  for (const t of tasks) {
    const key = t.area_id && areaIds.has(t.area_id) ? t.area_id : "";
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  const ordered = [
    ...pickers.areas.filter((a) => groups.has(a.id)).map((a) => ({ key: a.id, area: a, items: groups.get(a.id)! })),
    ...(groups.has("") ? [{ key: "", area: null, items: groups.get("")! }] : []),
  ];

  const tabs = (Object.keys(VIEWS) as View[]).map((v) => ({
    value: v,
    label: v === view && v !== "feitos" ? `${VIEWS[v]} (${tasks.length})` : VIEWS[v],
    href: v === "todos" ? "/afazeres" : `/afazeres?ver=${v}`,
  }));

  const empty: Record<View, string> = {
    todos: "Nenhum afazer em aberto",
    hoje: "Nada para hoje nem atrasado",
    proximos: "Nada marcado para os próximos dias",
    sem_data: "Nenhum afazer sem data",
    feitos: "Nada concluído nos últimos 14 dias",
  };

  return (
    <>
      <PageHeader title="Afazeres" subtitle="Sua lista geral de coisas a fazer, separada por área." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <IdeaRecorder autoStart={autoStart} copy={COPY} />

        <section>
          <Tabs items={tabs} current={view} />
          {view !== "feitos" && (
            <Card className="mb-5">
              <QuickTaskForm placeholder="Ou digite um afazer…" pickers={pickers} />
            </Card>
          )}
          {ordered.length === 0 ? (
            <EmptyState title={empty[view]}>{view === "todos" && "Toque no microfone e fale o que precisa fazer, ou digite aqui em cima."}</EmptyState>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
              {ordered.map((g) => (
                <Card
                  key={g.key || "geral"}
                  title={
                    <span className="flex min-h-8 items-center gap-2.5">
                      {g.area && <AreaIcon small template={g.area.template} icon={g.area.icon} />}
                      {g.area?.name ?? "Geral"}
                    </span>
                  }
                  action={<span className="flex min-h-8 items-center text-sm text-muted">{g.items.length}</span>}
                >
                  <TaskList tasks={g.items} pickers={pickers} />
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

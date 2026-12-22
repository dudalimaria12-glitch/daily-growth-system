import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AreaIcon } from "@/components/area-icon";
import { ContactPipeline } from "@/components/area-tools/contacts";
import { ContentCalendar, ContentPipeline } from "@/components/area-tools/content";
import { FinanceSummary } from "@/components/area-tools/finance-summary";
import { HabitWeek } from "@/components/area-tools/habits";
import { AreaNotes } from "@/components/area-tools/notes";
import { StudyReviews, StudyTool } from "@/components/area-tools/study";
import { PageHeader } from "@/components/page-header";
import { QuickTaskForm, TaskList } from "@/components/tasks";
import { BackLink, Badge, Card, Disclosure, Empty, Field, Progress, btnCls, inputCls } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { updateArea } from "@/lib/actions/areas";
import { createGoal, createProject } from "@/lib/actions/projects";
import { listPickers, TASK_COLS, type Task } from "@/lib/data/common";
import { shortDate, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { GOAL_HORIZON, GOAL_STATUS, PROJECT_STATUS } from "@/lib/options";

export const metadata: Metadata = { title: "Área" };

const INTRO: Record<string, string> = {
  carreira: "Documentos de início de carreira, cursos e certificados, plantões e protocolos de consulta.",
  estudos: "Questões, aulas, revisões espaçadas e desempenho por tema para a residência e o ENAMED.",
  daily: "Banco de ideias, pipeline de conteúdo, métricas e parcerias da Daily.",
  glow: "Eventos (como projetos), patrocinadores, conteúdo e finanças da Glow Girls.",
  agencia: "Clientes, pipeline comercial, calendário de conteúdo e finanças da agência.",
  financas_pessoais: "Resumo do mês. Lançamentos, orçamento e recorrentes ficam em Finanças.",
  financas_negocios: "Cada negócio com o seu livro, sem misturar com o pessoal.",
  saude: "Hábitos simples e flexíveis: treino, sono, alimentação, autocuidado. Sem cobrança diária.",
  fe: "Área privada: práticas espirituais, plano de leitura e reflexões.",
  casa: "Documentos e vencimentos, pendências de casa e listas.",
  lazer: "Viagens, lugares e experiências que você quer viver.",
};

export default async function AreaPage({ params }: PageProps<"/minha-vida/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await getDb();
  const { data: area } = await supabase
    .from("areas")
    .select("id, name, icon, color, is_private, template")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!area) notFound();

  const today = todayISO();
  const [tasks, projects, goals, pickers] = await Promise.all([
    supabase
      .from("tasks")
      .select(TASK_COLS)
      .eq("area_id", id)
      .is("deleted_at", null)
      .not("status", "in", "(concluida,arquivada)")
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("priority"),
    supabase.from("projects").select("id, title, status, due_date").eq("area_id", id).is("deleted_at", null).order("created_at", { ascending: false }),
    supabase.from("goals").select("id, title, status, horizon, progress").eq("area_id", id).is("deleted_at", null).order("created_at", { ascending: false }),
    listPickers(),
  ]);
  const taskList = (tasks.data ?? []) as Task[];
  const template = (area.template as string | null) ?? "geral";
  const back = `/minha-vida/${id}`;

  // Ferramentas longas ocupam a coluna larga sozinhas; nas curtas, as tarefas vêm logo abaixo.
  const longTool = ["carreira", "estudos", "daily", "glow", "agencia"].includes(template);

  const tasksCard = (
    <Card title={taskList.length ? `Tarefas da área (${taskList.length})` : "Tarefas da área"}>
      <QuickTaskForm placeholder="Nova tarefa nesta área…" defaults={{ area_id: id }} />
      <div className="mt-2">
        <TaskList tasks={taskList} pickers={pickers} empty="Nenhuma tarefa aberta nesta área." />
      </div>
    </Card>
  );

  return (
    <>
      <BackLink href="/minha-vida">Minha vida</BackLink>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <AreaIcon template={area.template} icon={area.icon} />
            <span className="min-w-0 grow basis-[min-content]">{area.name}</span>
          </span>
        }
        subtitle={INTRO[template] ?? "Tarefas, projetos e metas desta área."}
      />

      {/* No computador: a ferramenta da área à esquerda, o que é comum a todas à direita. */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] xl:grid-rows-[auto_1fr] xl:items-start xl:gap-5">
        <div className="min-w-0 empty:hidden xl:col-start-2">
          <AreaSoon template={template} />
        </div>

        <div className="grid min-w-0 gap-4 xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:gap-5">
          <AreaTool template={template} areaId={id} pickers={pickers} today={today} />
          {!longTool && tasksCard}
        </div>

        <div className="grid min-w-0 gap-4 xl:col-start-2 xl:gap-5">
          {longTool && tasksCard}

          <Card title="Projetos">
            <form action={createProject} className="flex gap-2">
              <input type="hidden" name="area_id" value={id} />
              <input name="title" required placeholder={template === "glow" ? "Novo evento ou projeto…" : "Novo projeto…"} className={inputCls} aria-label="Projeto" />
              <SubmitButton className={btnCls} pendingText="…">
                Criar
              </SubmitButton>
            </form>
            <div className="mt-2">
              {(projects.data ?? []).length === 0 ? (
                <Empty>Nenhum projeto.</Empty>
              ) : (
                <ul className="-mb-1 divide-y divide-line text-sm">
                  {(projects.data ?? []).map((p) => (
                    <li key={p.id}>
                      <Link href={`/projetos/${p.id}`} className="flex min-h-11 items-center gap-3 py-1.5 font-medium transition-colors hover:text-brand">
                        <span className="min-w-0 flex-1">{p.title}</span>
                        {p.due_date && <span className="shrink-0 text-xs font-normal text-muted">{shortDate(p.due_date)}</span>}
                        <Badge>{PROJECT_STATUS[p.status as keyof typeof PROJECT_STATUS]}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          <Card title="Metas">
            <form action={createGoal} className="flex gap-2">
              <input type="hidden" name="area_id" value={id} />
              <input name="title" required placeholder="Nova meta…" className={inputCls} aria-label="Meta" />
              <SubmitButton className={btnCls} pendingText="…">
                Criar
              </SubmitButton>
            </form>
            <div className="mt-2">
              {(goals.data ?? []).length === 0 ? (
                <Empty>Nenhuma meta.</Empty>
              ) : (
                <ul className="-mb-1 divide-y divide-line text-sm">
                  {(goals.data ?? []).map((g) => (
                    <li key={g.id}>
                      <Link href={`/metas/${g.id}`} className="grid gap-1.5 py-2.5 font-medium transition-colors hover:text-brand">
                        <span className="flex items-baseline gap-3">
                          <span className="min-w-0 flex-1">{g.title}</span>
                          <span className="shrink-0 text-xs font-normal text-muted">
                            {GOAL_HORIZON[g.horizon as keyof typeof GOAL_HORIZON]}
                            {g.status !== "ativa" && ` · ${GOAL_STATUS[g.status as keyof typeof GOAL_STATUS]}`}
                          </span>
                        </span>
                        <Progress value={g.progress} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          <AreaMoney template={template} />

          <Disclosure summary="Editar área" reveal>
            <form action={updateArea} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="back" value={back} />
              <Field label="Ícone">
                <input name="icon" defaultValue={area.icon ?? ""} className={inputCls} />
              </Field>
              <Field label="Nome">
                <input name="name" defaultValue={area.name} required className={inputCls} />
              </Field>
              <div className="col-span-2 flex flex-wrap items-center justify-between gap-3">
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" name="is_private" defaultChecked={area.is_private} className="size-4.5" /> Área privada
                </label>
                <SubmitButton className={btnCls}>Salvar</SubmitButton>
              </div>
            </form>
          </Disclosure>
        </div>
      </div>
    </>
  );
}

/** O que tem hora: primeiro no celular, no alto da coluna lateral no computador. */
function AreaSoon({ template }: { template: string }) {
  if (template === "estudos") return <StudyReviews />;
  if (template === "daily" || template === "glow" || template === "agencia") return <ContentCalendar context={template} />;
  return null;
}

/** Resumo financeiro das áreas que têm livro próprio. */
function AreaMoney({ template }: { template: string }) {
  return template === "daily" || template === "glow" || template === "agencia" ? <FinanceSummary ledgers={[template]} /> : null;
}

async function AreaTool({
  template,
  areaId,
  pickers,
  today,
}: {
  template: string;
  areaId: string;
  pickers: Awaited<ReturnType<typeof listPickers>>;
  today: string;
}) {
  switch (template) {
    case "carreira":
      return (
        <>
          <Shifts areaId={areaId} today={today} pickers={pickers} />
          <AreaNotes
            areaId={areaId}
            kinds={["documento", "certificado", "curso"]}
            title="Checklist de carreira: documentos, cursos e certificados"
            placeholder="Ex.: CRM definitivo, ACLS"
            checklist
            withDue
            withBody={false}
          />
          <AreaNotes
            areaId={areaId}
            kinds={["protocolo", "modelo", "link"]}
            title="Protocolos e referências (sem dados de pacientes)"
            placeholder="Ex.: Protocolo de sepse do hospital X"
          />
        </>
      );
    case "estudos":
      return (
        <>
          <StudyTool />
          <AreaNotes
            areaId={areaId}
            kinds={["link", "curso", "livro", "modelo"]}
            title="Trilhas, materiais e decks do Anki"
            placeholder="Ex.: Deck de cardio no Anki"
          />
        </>
      );
    case "daily":
      return (
        <>
          <ContentPipeline context="daily" />
          <ContactPipeline context="daily" title="Marcas, publis e parcerias" namePlaceholder="Nome da marca" />
        </>
      );
    case "glow":
      return (
        <>
          <ContactPipeline
            context="glow"
            title="Patrocinadores e parceiros"
            namePlaceholder="Marca ou parceiro"
            amountLabel="Valor acordado (R$)"
          />
          <ContentPipeline context="glow" title="Conteúdo e comunicação da Glow" />
        </>
      );
    case "agencia":
      return (
        <>
          <ContactPipeline
            context="agencia"
            title="Clientes e pipeline comercial"
            namePlaceholder="Cliente ou lead"
            amountLabel="Mensalidade (R$)"
          />
          <ContentPipeline context="agencia" title="Conteúdo por cliente" />
          <AreaNotes
            areaId={areaId}
            kinds={["modelo", "protocolo", "documento"]}
            title="Processos, briefings e modelos"
            placeholder="Ex.: Briefing de onboarding de cliente"
          />
        </>
      );
    case "financas_pessoais":
      return <FinanceSummary ledgers={["pessoal"]} />;
    case "financas_negocios":
      return <FinanceSummary ledgers={["glow", "agencia", "daily"]} />;
    case "saude":
      return (
        <HabitWeek
          areaId={areaId}
          title="Hábitos de saúde e rotina"
          suggestions={["Treino", "Dormir 7h ou mais", "Beber 2 L de água", "Caminhada", "Skincare", "Refeição planejada"]}
        />
      );
    case "fe":
      return (
        <>
          <HabitWeek
            areaId={areaId}
            title="Práticas espirituais"
            suggestions={["Leitura bíblica", "Oração da manhã", "Terço", "Missa", "Lectio Divina", "Exame de consciência"]}
          />
          <AreaNotes areaId={areaId} kinds={["reflexao"]} title="Reflexões, orações e intenções" placeholder="Reflexão ou intenção" />
        </>
      );
    case "casa":
      return (
        <>
          <AreaNotes
            areaId={areaId}
            kinds={["documento"]}
            title="Documentos e vencimentos"
            placeholder="Ex.: Passaporte, CNH"
            checklist
            withDue
            withBody={false}
          />
          <AreaNotes areaId={areaId} kinds={["nota"]} title="Listas (compras, casa, presentes)" placeholder="Ex.: Cortina da sala" checklist withBody={false} />
        </>
      );
    case "lazer":
      return (
        <AreaNotes
          areaId={areaId}
          kinds={["nota", "link"]}
          title="Viagens, lugares e experiências"
          placeholder="Ex.: Conhecer Jericoacoara"
          checklist
        />
      );
    default:
      return null;
  }
}

/** Plantões e compromissos profissionais: tarefas com horário nesta área. */
async function Shifts({ areaId, today, pickers }: { areaId: string; today: string; pickers: Awaited<ReturnType<typeof listPickers>> }) {
  const { supabase } = await getDb();
  const rows = ((
    await supabase
      .from("tasks")
      .select(TASK_COLS)
      .eq("area_id", areaId)
      .is("deleted_at", null)
      .not("starts_at", "is", null)
      .gte("due_date", today)
      .order("starts_at")
      .limit(20)
  ).data ?? []) as Task[];
  return (
    <Card title="Plantões e compromissos profissionais">
      <QuickTaskForm placeholder="Ex.: Plantão UPA" defaults={{ area_id: areaId, due_date: today }} withTime expanded />
      <div className="mt-2">
        <TaskList tasks={rows} pickers={pickers} empty="Nenhum plantão agendado. Informe data e horário ao adicionar." />
      </div>
    </Card>
  );
}

import type { Metadata } from "next";
import { CalendarRange } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { currentWeekDays } from "@/lib/dates";

export const metadata: Metadata = { title: "Semana" };

export default function SemanaPage() {
  const days = currentWeekDays();
  return (
    <>
      <PageHeader title="Esta semana" subtitle="Tarefas, projetos ativos e agenda da semana." />
      <ol className="mb-6 grid grid-cols-7 gap-1.5">
        {days.map((d) => (
          <li
            key={d.key}
            aria-current={d.isToday ? "date" : undefined}
            className={[
              "flex flex-col items-center rounded-2xl py-2 text-xs",
              d.isToday ? "bg-brand text-on-brand" : "bg-surface text-muted",
            ].join(" ")}
          >
            <span className="capitalize">{d.weekday}</span>
            <span className="text-base font-semibold">{d.day}</span>
          </li>
        ))}
      </ol>
      <EmptyState icon={CalendarRange} title="Nada planejado ainda" stage="Chega na Etapa 2">
        Quando as tarefas e projetos existirem, a semana mostra o que vence em cada dia
        e quanto tempo você já comprometeu.
      </EmptyState>
    </>
  );
}

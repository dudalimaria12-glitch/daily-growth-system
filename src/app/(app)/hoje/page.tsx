import type { Metadata } from "next";
import { CalendarDays, Star } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth";
import { formatToday, greeting } from "@/lib/dates";

export const metadata: Metadata = { title: "Hoje" };

export default async function HojePage() {
  const user = await requireUser();
  const today = formatToday();

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user.name}`}
        subtitle={today.charAt(0).toUpperCase() + today.slice(1)}
      />
      <div className="grid gap-4">
        <EmptyState icon={Star} title="Top 3 do dia" stage="Chega na Etapa 2">
          Aqui vão aparecer as três prioridades que você escolher na revisão da manhã,
          as tarefas atrasadas e as de energia leve para dias puxados.
        </EmptyState>
        <EmptyState icon={CalendarDays} title="Agenda de hoje" stage="Chega na Etapa 3">
          Seus compromissos do Google Calendar vão aparecer aqui, junto com os blocos
          de foco criados pelo Duda OS.
        </EmptyState>
      </div>
    </>
  );
}

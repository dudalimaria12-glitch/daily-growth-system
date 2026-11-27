import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Calendário" };

export default function Page() {
  return (
    <>
      <PageHeader title="Calendário" subtitle="Compromissos e blocos com horário." />
      <EmptyState icon={CalendarDays} title="Google Calendar ainda não conectado" stage="Chega na Etapa 3">
        Você vai escolher quais calendários aparecem aqui. Os blocos criados pelo app ficam num calendário separado chamado Duda OS.
      </EmptyState>
    </>
  );
}

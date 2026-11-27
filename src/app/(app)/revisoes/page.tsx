import type { Metadata } from "next";
import { ClipboardCheck } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Revisões" };

export default function Page() {
  return (
    <>
      <PageHeader title="Revisões" subtitle="Diária, semanal, mensal e anual." />
      <EmptyState icon={ClipboardCheck} title="Nenhuma revisão registrada" stage="Chega na Etapa 2">
        A revisão diária vai te guiar por processar a Inbox, olhar a agenda e escolher o Top 3. A semanal revisa projetos, atrasadas e a capacidade da semana.
      </EmptyState>
    </>
  );
}

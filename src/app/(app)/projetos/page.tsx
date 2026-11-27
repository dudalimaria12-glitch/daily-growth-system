import type { Metadata } from "next";
import { FolderKanban } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Projetos" };

export default function Page() {
  return (
    <>
      <PageHeader title="Projetos" subtitle="Iniciativas com resultado definido, tarefas e prazo." />
      <EmptyState icon={FolderKanban} title="Nenhum projeto ainda" stage="Chega na Etapa 2">
        Cada projeto terá área, meta ligada, tarefas, marcos e uma barra de progresso.
      </EmptyState>
    </>
  );
}

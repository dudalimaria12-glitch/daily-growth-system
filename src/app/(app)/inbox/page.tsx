import type { Metadata } from "next";
import { Inbox } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Inbox" };

export default function Page() {
  return (
    <>
      <PageHeader title="Inbox" subtitle="Tudo que ainda não foi organizado entra aqui primeiro." />
      <EmptyState icon={Inbox} title="Sua Inbox está vazia" stage="Chega na Etapa 2">
        Na próxima etapa você vai capturar uma ideia, tarefa ou lembrete em um toque, de qualquer tela, sem precisar classificar na hora.
      </EmptyState>
    </>
  );
}

import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Biblioteca" };

export default function Page() {
  return (
    <>
      <PageHeader title="Biblioteca" subtitle="Materiais, referências, protocolos e aprendizados." />
      <EmptyState icon={BookOpen} title="Biblioteca vazia" stage="Chega na Etapa 5">
        Notas, links, livros, cursos, protocolos e modelos de mensagem, com busca e ligação a tarefas e projetos.
      </EmptyState>
    </>
  );
}

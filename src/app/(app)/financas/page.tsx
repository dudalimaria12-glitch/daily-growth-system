import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Finanças" };

export default function Page() {
  return (
    <>
      <PageHeader title="Finanças" subtitle="Pessoal e cada negócio, sempre separados." />
      <EmptyState icon={Wallet} title="Nenhum lançamento ainda" stage="Chega na Etapa 4">
        Receitas e despesas manuais, categorias, recorrentes, orçamento do mês, dívidas e metas de economia, com livros separados para Pessoal, Glow Girls, Agência e Daily.
      </EmptyState>
    </>
  );
}

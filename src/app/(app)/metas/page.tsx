import type { Metadata } from "next";
import { Target } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Metas" };

export default function Page() {
  return (
    <>
      <PageHeader title="Metas" subtitle="Objetivos anuais, trimestrais e mensais." />
      <EmptyState icon={Target} title="Nenhuma meta ainda" stage="Chega na Etapa 2">
        As metas terão por que importa, como vou saber, obstáculos, recompensa e o próximo passo. As 11 metas de 2027 do Notion entram no primeiro lote da migração, depois do seu ok.
      </EmptyState>
    </>
  );
}

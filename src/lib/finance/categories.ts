import type { LEDGERS } from "@/lib/options";

/** Sugestões de categoria por livro (a usuária pode digitar outras). */
export const CATEGORIES: Record<keyof typeof LEDGERS, { receita: string[]; despesa: string[] }> = {
  pessoal: {
    receita: ["Plantão", "Consultas", "Procedimentos", "Honorários", "Pró-labore", "Salário (CLT)", "Bolsa de residência", "Distribuição de lucros", "Rendimentos", "Outros"],
    despesa: [
      "Moradia",
      "Alimentação",
      "Transporte",
      "Saúde",
      "Estudos e cursos",
      "CRM e conselho",
      "Seguro e previdência",
      "Impostos",
      "INSS",
      "Lazer",
      "Roupas",
      "Assinaturas",
      "Dízimo/doações",
      "Dívidas",
      "Investimentos",
      "Outros",
    ],
  },
  glow: {
    receita: ["Ingressos", "Patrocínio", "Produtos", "Desafio", "Parceria"],
    despesa: ["Local", "Buffet", "Brindes", "Decoração", "Fotografia", "Marketing", "Taxas", "Outros"],
  },
  agencia: {
    receita: ["Mensalidade", "Projeto avulso", "Consultoria"],
    despesa: ["Ferramentas", "Freelancers", "Impostos", "Tráfego", "Equipamento", "Outros"],
  },
  daily: {
    receita: ["Publi", "Afiliados", "Produto digital", "UGC"],
    despesa: ["Equipamento", "Edição", "Ferramentas", "Cenário", "Outros"],
  },
};

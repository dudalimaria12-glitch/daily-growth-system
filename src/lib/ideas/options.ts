/** Rótulos da aba Ideias (valores iguais aos do banco). */

export const IDEA_CATEGORY = {
  daily: "Daily",
  glow: "Glow Girls",
  agencia: "Agência",
  estudos: "Estudos",
  carreira: "Carreira",
  financas: "Finanças",
  saude: "Saúde",
  fe: "Fé",
  casa: "Casa",
  lazer: "Lazer",
  pessoal: "Pessoal",
  outro: "Outros",
} as const;

export const IDEA_KIND = {
  ideia: "Ideia",
  tarefa: "Tarefa",
  lembrete: "Lembrete",
  reflexao: "Reflexão",
  pergunta: "Pesquisar",
} as const;

export type IdeaCategory = keyof typeof IDEA_CATEGORY;
export type IdeaKind = keyof typeof IDEA_KIND;

/** Categoria da ideia → modelo da área em "Minha vida" (areas.template). */
export const CATEGORY_TO_AREA_TEMPLATE: Partial<Record<IdeaCategory, string>> = {
  daily: "daily",
  glow: "glow",
  agencia: "agencia",
  estudos: "estudos",
  carreira: "carreira",
  financas: "financas_pessoais",
  saude: "saude",
  fe: "fe",
  casa: "casa",
  lazer: "lazer",
};

/** Ideias de conteúdo podem ir direto para o pipeline de conteúdo. */
export const CATEGORY_TO_CONTENT_CONTEXT: Partial<Record<IdeaCategory, "daily" | "glow" | "agencia">> = {
  daily: "daily",
  glow: "glow",
  agencia: "agencia",
};

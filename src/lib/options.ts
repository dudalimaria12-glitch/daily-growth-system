/** Rótulos em português para os valores guardados no banco. */

export const TASK_STATUS = {
  inbox: "Inbox",
  proxima: "Próxima",
  em_andamento: "Em andamento",
  aguardando: "Aguardando",
  concluida: "Concluída",
  arquivada: "Arquivada",
} as const;

export const PRIORITY = { 1: "Alta", 2: "Normal", 3: "Baixa", 4: "Algum dia" } as const;

export const PROJECT_STATUS = {
  planejado: "Planejado",
  ativo: "Ativo",
  pausado: "Pausado",
  concluido: "Concluído",
  cancelado: "Cancelado",
} as const;

export const GOAL_STATUS = {
  ideia: "Ideia",
  ativa: "Ativa",
  pausada: "Pausada",
  concluida: "Concluída",
  abandonada: "Abandonada",
} as const;

export const GOAL_HORIZON = { ano: "Anual", trimestre: "Trimestral", mes: "Mensal" } as const;

export const INBOX_KIND = {
  tarefa: "Tarefa",
  ideia: "Ideia",
  meta: "Meta",
  lembrete: "Lembrete",
  pesquisa: "Pesquisar",
  despesa: "Despesa",
  contato: "Contato",
  referencia: "Referência",
} as const;

export const LEDGERS = {
  pessoal: "Pessoal",
  glow: "Glow Girls",
  agencia: "Agência",
  daily: "Daily",
} as const;

export const LIBRARY_KIND = {
  nota: "Nota",
  link: "Link",
  livro: "Livro",
  curso: "Curso",
  protocolo: "Protocolo",
  modelo: "Modelo",
  documento: "Documento",
  certificado: "Certificado",
  reflexao: "Reflexão",
} as const;

export const LIBRARY_STATUS = { quero: "Quero fazer", em_andamento: "Em andamento", concluido: "Concluído" } as const;

export const CONTENT_STATUS = {
  ideia: "Ideia",
  selecionado: "Selecionado",
  roteiro: "Roteiro",
  gravacao: "Gravação",
  edicao: "Edição",
  revisao: "Revisão",
  agendado: "Agendado",
  publicado: "Publicado",
} as const;

export const CONTENT_FORMAT = {
  reels: "Reels",
  carrossel: "Carrossel",
  stories: "Stories",
  post: "Post",
  video: "Vídeo",
  live: "Live",
} as const;

export const STUDY_KIND = { questoes: "Questões", aula: "Aula", revisao: "Revisão", simulado: "Simulado" } as const;

export const CONTACT_STAGE = {
  prospect: "Prospectar",
  conversa: "Em conversa",
  proposta: "Proposta enviada",
  fechado: "Fechado",
  ativo: "Ativo",
  perdido: "Perdido",
} as const;

export const CONTEXTS = ["daily", "glow", "agencia"] as const;
export type ContentContext = (typeof CONTEXTS)[number];

export function keys<T extends object>(o: T) {
  return Object.keys(o) as (keyof T & string)[];
}

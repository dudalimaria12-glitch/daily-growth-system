import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  ListChecks,
  Compass,
  FolderKanban,
  Inbox,
  LayoutGrid,
  Lightbulb,
  Repeat,
  Search,
  Settings,
  Sun,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  description: string;
};

/** As telas da seção 4 do Documento Mestre, na ordem do menu. */
export const NAV_ITEMS: NavItem[] = [
  { href: "/hoje", label: "Hoje", icon: Sun, description: "Compromissos, Top 3 e próximos passos do dia." },
  { href: "/semana", label: "Semana", icon: CalendarRange, description: "Tarefas, projetos ativos e agenda da semana." },
  { href: "/inbox", label: "Inbox", icon: Inbox, description: "Captura rápida de tudo que ainda não foi organizado." },
  { href: "/afazeres", label: "Afazeres", icon: ListChecks, description: "Sua lista geral de afazeres: fale em áudio e a IA organiza." },
  { href: "/ideias", label: "Ideias", icon: Lightbulb, description: "Fale suas ideias em áudio e a IA organiza por área." },
  { href: "/projetos", label: "Projetos", icon: FolderKanban, description: "Iniciativas com resultado definido, tarefas e prazo." },
  { href: "/metas", label: "Metas", icon: Target, description: "Objetivos anuais, trimestrais e mensais." },
  { href: "/minha-vida", label: "Minha vida", icon: Compass, description: "Suas áreas da vida, com metas e projetos de cada uma." },
  { href: "/calendario", label: "Calendário", icon: CalendarDays, description: "Seus compromissos e os eventos do Google Agenda, sincronizados." },
  { href: "/financas", label: "Finanças", icon: Wallet, description: "Gráficos, lançamentos, impostos e assistente financeiro." },
  { href: "/biblioteca", label: "Biblioteca", icon: BookOpen, description: "Materiais, referências, protocolos e aprendizados." },
  { href: "/revisoes", label: "Revisões", icon: ClipboardCheck, description: "Revisões diária, semanal, mensal e anual." },
  { href: "/rotinas", label: "Rotinas", icon: Repeat, description: "O que se repete (academia, plantões, contas) vira tarefa sozinho." },
  { href: "/buscar", label: "Buscar", icon: Search, description: "Encontre qualquer tarefa, projeto, ideia, nota ou lançamento." },
];

export const SETTINGS_ITEM: NavItem = {
  href: "/configuracoes",
  label: "Configurações",
  icon: Settings,
  description: "Conta, fuso horário, integrações e exportação.",
};

function byHref(...hrefs: string[]) {
  return hrefs.map((h) => NAV_ITEMS.find((i) => i.href === h)!);
}

/** Menu lateral em grupos, do dia a dia ao longo prazo. */
export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  { label: "Dia a dia", items: byHref("/hoje", "/semana", "/afazeres", "/inbox", "/ideias", "/calendario") },
  { label: "Planejar", items: byHref("/projetos", "/metas", "/rotinas", "/revisoes") },
  { label: "Vida", items: byHref("/minha-vida", "/financas", "/biblioteca") },
];

/** Barra inferior do celular: as 4 telas mais usadas + "Mais". A Inbox fica no botão de captura. */
export const MOBILE_TABS: NavItem[] = [
  ...byHref("/hoje", "/semana", "/minha-vida", "/financas"),
  { href: "/mais", label: "Mais", icon: LayoutGrid, description: "Todas as telas." },
];

export function findNavItem(href: string) {
  return [...NAV_ITEMS, SETTINGS_ITEM].find((i) => i.href === href);
}

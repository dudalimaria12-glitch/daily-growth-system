# Arquitetura do Duda OS

Resumo das escolhas aprovadas no plano (auditoria de novembro de 2026) e de como
o código está organizado. Atualize este arquivo a cada etapa.

## Visão geral

```
Celular / computador (PWA)
        │  HTTPS
        ▼
Next.js na Cloudflare (Workers) ── proxy.ts renova a sessão e protege as telas
        │  @supabase/ssr (cookies httpOnly)
        ▼
Supabase: Auth (Google) + Postgres com RLS (+ Storage e Cron nas próximas etapas)
        │  (Etapa 3) OAuth no servidor
        ▼
Google Calendar
```

## Decisões

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Framework | Next.js 16 (App Router, TypeScript) | Um só código para celular e computador; servidor embutido para OAuth e segredos. |
| Estilo | Tailwind CSS 4 com tokens de cor em `globals.css` | Sem biblioteca de componentes pesada; tema claro e escuro automáticos. |
| Banco | Postgres no Supabase | Relacional (tarefas ↔ projetos ↔ metas), exportável em SQL/CSV, backups. |
| Segurança dos dados | Row Level Security em todas as tabelas (`auth.uid() = user_id`) | Mesmo com a chave pública, cada conta só enxerga os próprios registros. |
| Login | Supabase Auth com Google, fluxo PKCE, sessão em cookies | Sem senha nova; o servidor valida o usuário em cada tela. |
| Exclusão | Coluna `deleted_at` (lixeira) | Proteção contra exclusão acidental (seção 22 do Documento Mestre). |
| Status e tipos | `text` + `CHECK` em vez de enum | Fácil de evoluir com migrações simples. |
| Cache | `cacheComponents` desligado; páginas renderizadas a cada pedido | Todo o app é pessoal e autenticado; mais simples de manter. |
| PWA | `app/manifest.ts` + `public/sw.js` escrito à mão | Sem dependência extra; páginas com rede primeiro, estáticos em cache, tela offline. Dados pessoais da API não vão para o cache. |
| Notion | Só leitura, migração única por lotes | O app não depende do Notion. Cada registro importado guarda `notion_url`. |
| Fuso | `America/Fortaleza` (campo `profiles.timezone`) | Datas de "hoje" e da semana calculadas no fuso da usuária. |

## Estrutura de pastas

```
src/
  proxy.ts                 # roda antes de cada página: sessão + redirecionamento para /login
  app/
    (app)/                 # telas internas (exigem login), com o layout de navegação
      hoje/ semana/ inbox/ projetos/ metas/ minha-vida/
      calendario/ financas/ biblioteca/ revisoes/ configuracoes/ mais/
    login/                 # tela de entrada + server action do Google
    auth/callback/         # troca o código do Google pela sessão
    auth/sair/             # encerra a sessão (POST)
    configurar/            # aviso quando faltam as variáveis do Supabase
    manifest.ts            # manifesto do PWA
  components/              # navegação, cabeçalho, estado vazio, menu da conta
  lib/
    supabase/              # clientes do Supabase (servidor e proxy) e leitura do ambiente
    auth.ts                # requireUser(): usuária validada no servidor
    nav.ts                 # as 10 telas do menu
    dates.ts               # datas no fuso da usuária
    data/                  # consultas ao banco por assunto (ex.: áreas)
supabase/
  migrations/              # SQL versionado; aplicar em ordem
public/
  sw.js, offline.html, icons/
```

## Banco de dados (Etapa 1)

Tabelas criadas: `profiles`, `areas`, `goals`, `projects`, `tasks`, `inbox_items`,
`routines`, `reviews`, `contacts`, `tags`, `taggings`, `links`.

- Todas têm `id`, `user_id`, `created_at`, `updated_at` (atualizado por gatilho) e `deleted_at`.
- O gatilho `on_auth_user_created` cria o perfil e as 11 áreas do Documento Mestre
  no primeiro login. "Fé e vida espiritual" nasce marcada como privada.
- Campos já previstos para as próximas etapas: `tasks.calendar_event_id` (Etapa 3),
  `tasks.top3_on`, `tasks.follow_up_on` e `waiting_for` (itens aguardando), `notion_url`
  (migração).
- Tabelas de agenda, finanças e módulos especializados entram nas migrações das
  etapas 3, 4 e 5.

## Segurança

- Chaves secretas nunca ficam no código nem no navegador; só a URL e a chave
  publishable do Supabase são públicas.
- Cabeçalhos de segurança (`X-Frame-Options`, `nosniff`, `Referrer-Policy`,
  `Permissions-Policy`) em `next.config.ts`.
- Redirecionamentos após o login só aceitam caminhos internos (evita open redirect).
- O app é de uso individual: depois do primeiro login, desligar novos cadastros no Supabase.
- Sem dados identificáveis de pacientes (regra do Documento Mestre).

## Etapa 2 (dezembro de 2026): ferramentas das abas

Migração `20261212000000_etapa2_ferramentas.sql` (idempotente, já aplicada no Supabase):
`transactions`, `budgets`, `library_items`, `content_items`, `study_logs`, `habits`,
`habit_logs`; `areas.template` (decide a ferramenta especial de cada área) e
`contacts.stage`/`contacts.amount` (pipeline de patrocinadores e clientes).

- Escritas por Server Actions em `src/lib/actions/*` (sempre com a usuária validada;
  o RLS filtra por `user_id`). Exclusão = `deleted_at` (lixeira).
- Telas: Hoje (Top 3, atrasadas, compromissos, hábitos), Semana, Inbox (converter em
  tarefa/projeto/meta/biblioteca/despesa), Projetos e Metas (com detalhe), Minha vida
  (página por área com a ferramenta do modelo), Calendário (mês + link para o Google
  Agenda), Finanças (livros separados, orçamento, recorrentes, CSV), Biblioteca, Revisões
  (diária/semanal/mensal/anual) e Configurações (senha e exportação JSON).
- Ferramentas por área (`src/components/area-tools`): estudos (questões, revisão
  espaçada, temas frágeis), conteúdo (pipeline ideia → publicado com métricas), contatos
  (patrocinadores/clientes), hábitos, resumo financeiro e listas/checklists da biblioteca.
- Login: Google **e** e-mail/senha (cadastro, recuperação de senha, `/auth/confirm`).
  O "Confirm email" do Supabase está ligado: o envio padrão do Supabase só entrega para
  e-mails da equipe do projeto e tem limite por hora; para abrir cadastro a outras pessoas,
  configure um SMTP próprio em Authentication → Emails.

## Etapa 3 (dezembro de 2026): nova cara e assistente financeiro

- **Visual:** trocado em dezembro de 2026 pela "janela de vento" (ver a próxima seção). As peças comuns (`Card`, `Stat`, `Tabs`, `Callout`, botões e campos) continuam em `src/components/ui.tsx`.
- **Gráficos:** `src/components/charts.tsx`, em HTML/SVG renderizado no servidor, sem biblioteca. Receitas em azul e despesas em coral (par validado para daltonismo nos dois temas), com legenda e tabela para leitor de tela.
- **Finanças** virou três telas: `/financas` (visão geral com gráficos e o assistente), `/financas/lancamentos` (lançar, orçamentos, fixos, CSV) e `/financas/impostos` (simulador PF x PJ, agenda de obrigações, checklist e perfil).
- **Motor de impostos:** `src/lib/finance/tax.ts`, com as tabelas de 2026 (IRPF com a redução da Lei 15.270/2025, INSS, Simples Anexos III e V com fator R, Lucro Presumido). Atualize `PARAMS` todo mês de janeiro.
- **Perfil financeiro** (regime, dependentes, livro-caixa, ISS, reserva, categorias de trabalho) fica nos metadados da conta (`user_metadata.finance_profile`), sem tabela nova nem migração.

## Identidade visual "A janela de vento" (dezembro de 2026)

- **Ideia:** o dia é a janela de vento e o Top 3 é a vela. O arco do dia vai das 6h à meia-noite, a vela voa na hora de agora e cada prioridade é um gomo que enche quando é concluída. Amarelo é compromisso com hora que ainda vem.
- **Guia:** `DESIGN.md` (cores, letra, peças, regras e o que não fazer) e `PRODUCT.md` (para quem é e como o app fala). Leia os dois antes de mexer em qualquer tela.
- **Onde fica:** tokens em `src/app/globals.css`, peças em `src/components/ui.tsx`, vela em `src/components/kite.tsx`, arco do dia em `src/components/day-arc.tsx`.
- **Letra:** só a Anek Latin (`next/font`), com largura variável: títulos mais largos, texto quase normal.
- **Temas:** claro e escuro seguem o aparelho. Todo texto passa em contraste AA nos dois.
- **Letra grande:** os tamanhos usam `rem`, então o app acompanha o tamanho de letra escolhido no celular.

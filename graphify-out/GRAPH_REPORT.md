# Graph Report - daily-growth-system  (2026-12-15)

## Corpus Check
- 86 files · ~28,726 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: .example 1, (none) 1, .ico 1)

## Summary
- 481 nodes · 1889 edges · 29 communities (21 shown, 8 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `abeed9ad`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- getDb
- lucide-react
- ui.tsx
- financas/page.tsx
- minha-vida/[id]/page.tsx
- todayISO
- createClient
- Configuração do Duda OS
- SubmitButton
- package.json
- compilerOptions
- 20261127000000_fundacao.sql
- steps
- dependencies
- scripts
- react
- eslint.config.mjs
- @opennextjs/cloudflare
- AGENTS.md
- package.json
- metas/page.tsx

## God Nodes (most connected - your core abstractions)
1. `getDb()` - 91 edges
2. `refresh()` - 51 edges
3. `check()` - 50 edges
4. `next` - 44 edges
5. `uuid()` - 42 edges
6. `todayISO()` - 42 edges
7. `SubmitButton()` - 41 edges
8. `Card()` - 36 edges
9. `PageHeader()` - 31 edges
10. `Empty()` - 31 edges

## Surprising Connections (you probably didn't know these)
- `createContact()` --calls--> `todayISO()`  [EXTRACTED]
  src/lib/actions/areas.ts → src/lib/dates.ts
- `createStudyLog()` --calls--> `addDays()`  [EXTRACTED]
  src/lib/actions/areas.ts → src/lib/dates.ts
- `createStudyLog()` --calls--> `todayISO()`  [EXTRACTED]
  src/lib/actions/areas.ts → src/lib/dates.ts
- `saveReview()` --calls--> `todayISO()`  [EXTRACTED]
  src/lib/actions/areas.ts → src/lib/dates.ts
- `updateContact()` --calls--> `todayISO()`  [EXTRACTED]
  src/lib/actions/areas.ts → src/lib/dates.ts

## Import Cycles
- None detected.

## Communities (29 total, 8 thin omitted)

### Community 0 - "getDb"
Cohesion: 0.19
Nodes (60): advanceContent(), createContact(), createContent(), createHabit(), createStudyLog(), deleteContact(), deleteContent(), deleteHabit() (+52 more)

### Community 1 - "lucide-react"
Cohesion: 0.19
Nodes (16): lucide-react, ConfiguracoesPage(), Section(), AppLayout(), MaisPage(), metadata, BottomTabs(), isActive() (+8 more)

### Community 2 - "ui.tsx"
Cohesion: 0.12
Nodes (27): next, react, server-only, Item, metadata, metadata, PASSWORD_MSG, Item (+19 more)

### Community 3 - "financas/page.tsx"
Cohesion: 0.12
Nodes (24): csvCell(), GET(), CATEGORIES, metadata, Content, PILLARS, FinanceSummary(), Stat() (+16 more)

### Community 4 - "minha-vida/[id]/page.tsx"
Cohesion: 0.22
Nodes (18): CalendarioPage(), googleLink(), metadata, metadata, metadata, ProjetoPage(), metadata, PickerSelect() (+10 more)

### Community 5 - "todayISO"
Cohesion: 0.23
Nodes (14): GET(), TABLES, HojePage(), metadata, SemanaPage(), Habit, HabitWeek(), WEEK (+6 more)

### Community 6 - "createClient"
Cohesion: 0.07
Nodes (44): @supabase/ssr@^0.12.7, @supabase/ssr, metadata, MinhaVidaPage(), GET(), loginWithError(), GET(), POST() (+36 more)

### Community 7 - "Configuração do Duda OS"
Cohesion: 0.09
Nodes (20): Arquitetura do Duda OS, Banco de dados (Etapa 1), Decisões, Estrutura de pastas, Etapa 2 (dezembro de 2026): ferramentas das abas, Segurança, Visão geral, 1. Criar o projeto no Supabase (+12 more)

### Community 8 - "SubmitButton"
Cohesion: 0.26
Nodes (30): BibliotecaPage(), FinancasPage(), InboxPage(), MetaPage(), MetasPage(), AreaPage(), AreaTool(), INTRO (+22 more)

### Community 9 - "package.json"
Cohesion: 0.18
Nodes (11): devDependencies, tailwindcss@4.3.3, @tailwindcss/turbopack@4.3.3, @types/react@^19, @types/react-dom@^19, typescript@^5, tailwindcss, @tailwindcss/turbopack (+3 more)

### Community 10 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 11 - "20261127000000_fundacao.sql"
Cohesion: 0.09
Nodes (36): goals_area_idx, inbox_open_idx, links_record_idx, on_auth_user_created, projects_area_idx, projects_goal_idx, public.areas, public.contacts (+28 more)

### Community 12 - "steps"
Cohesion: 0.13
Nodes (14): jobs, verificar, name, on, pull_request, push, branches, run (+6 more)

### Community 13 - "dependencies"
Cohesion: 0.22
Nodes (9): dependencies, lucide-react@^1.81.0, next@16.4.6, react@19.3.0, react-dom@19.3.0, server-only@^0.0.1, @supabase/supabase-js@^2.119.2, react-dom (+1 more)

### Community 14 - "scripts"
Cohesion: 0.20
Nodes (10): scripts, build, cf:build, cf-typegen, deploy, dev, lint, preview (+2 more)

### Community 15 - "react"
Cohesion: 0.38
Nodes (4): metadata, RootLayout(), viewport, ServiceWorkerRegister()

### Community 16 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@16.4.6, eslint, eslint-config-next

### Community 17 - "@opennextjs/cloudflare"
Cohesion: 0.40
Nodes (3): nextConfig, @opennextjs/cloudflare@^1.21.0, @opennextjs/cloudflare

### Community 18 - "AGENTS.md"
Cohesion: 0.50
Nodes (3): graphify, graphify, This is NOT the Next.js you know

### Community 22 - "package.json"
Cohesion: 0.20
Nodes (9): @types/node@^20, wrangler@^4.173.1, engines, node, name, private, version, @types/node (+1 more)

### Community 23 - "metas/page.tsx"
Cohesion: 0.40
Nodes (4): Goal, metadata, GOAL_HORIZON, GOAL_STATUS

## Knowledge Gaps
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `ui.tsx` to `getDb`, `lucide-react`, `financas/page.tsx`, `minha-vida/[id]/page.tsx`, `todayISO`, `createClient`, `SubmitButton`, `dependencies`, `react`, `@opennextjs/cloudflare`, `package.json`, `metas/page.tsx`, `manifest.ts`, `not-found.tsx`, `app/page.tsx`?**
  _High betweenness centrality (0.187) - this node is a cross-community bridge._
- **Should `ui.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1214574898785425 - nodes in this community are weakly interconnected._
- **Why does `getDb()` connect `getDb` to `lucide-react`, `ui.tsx`, `financas/page.tsx`, `minha-vida/[id]/page.tsx`, `todayISO`, `createClient`, `SubmitButton`, `metas/page.tsx`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Should `financas/page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12183908045977011 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `lucide-react` to `ui.tsx`, `financas/page.tsx`, `minha-vida/[id]/page.tsx`, `todayISO`, `createClient`, `SubmitButton`, `dependencies`, `package.json`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `createClient` be split into smaller, more focused modules?**
  _Cohesion score 0.07049180327868852 - nodes in this community are weakly interconnected._
- **Should `Configuração do Duda OS` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
# daily-growth-system
Sistema de estratégia, produção de conteúdo, crescimento e monetização da marca Daily.

---

## Duda OS

Este repositório também abriga o **Duda OS**, o aplicativo pessoal de organização da vida
(tarefas, projetos, metas, agenda, finanças, estudos, Daily, Glow Girls, agência, saúde e fé).

- App web responsivo e instalável (PWA), em Next.js.
- Banco de dados próprio (Postgres no Supabase), com segurança por linha.
- Login com a conta Google.
- Hospedagem na Cloudflare (Workers, adaptador OpenNext).
- O Notion é só referência e fonte de uma migração única; o app não depende dele.

### Estado atual: Etapa 1 (Fundação)

| Pronto | Próximas etapas |
| --- | --- |
| Login com Google, sessão protegida e botão de sair | Etapa 2: Inbox, tarefas, projetos, metas, Hoje e Semana de verdade |
| Navegação com as 10 telas (menu lateral no computador, barra inferior no celular) | Etapa 3: Google Calendar |
| Banco com o núcleo (áreas, metas, projetos, tarefas, Inbox, rotinas, revisões, contatos, tags, links) | Etapa 4: Finanças e backup diário |
| As 11 áreas da vida criadas no primeiro login | Etapa 5: módulos especializados |
| PWA instalável com tela offline | |

### Documentação

- [Configuração passo a passo](docs/configuracao.md): Supabase, login Google, Cloudflare e rodar localmente.
- [Arquitetura e decisões](docs/arquitetura.md).

### Comandos

```bash
npm install
cp .env.example .env.local   # preencha com os dados do Supabase
npm run dev                  # http://localhost:3000
npm run lint && npm run typecheck && npm run build
```

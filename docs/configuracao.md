# Configuração do Duda OS

Este guia liga o código às suas contas. Nenhuma senha ou chave vai para o
GitHub: tudo fica nas configurações do Supabase, do Google Cloud e da Cloudflare.

Ordem: **1. Supabase → 2. Banco → 3. Google (login) → 4. Cloudflare → 5. Instalar no celular.**

---

## 1. Criar o projeto no Supabase

1. Entre em <https://supabase.com> com seu e-mail e crie uma organização (plano Free).
2. **New project**: nome `duda-os`, região **South America (São Paulo)**, gere e
   guarde a senha do banco num gerenciador de senhas.
3. Quando o projeto terminar de subir, abra **Project Settings → API Keys** e anote:
   - **Project URL** (`https://xxxx.supabase.co`) → `NEXT_PUBLIC_SUPABASE_URL`
   - **Publishable key** (`sb_publishable_...`) → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

   Essas duas são públicas por natureza (o navegador usa). A segurança vem das
   regras de acesso por linha do banco. **Nunca** use a chave `secret`/`service_role` no app.

## 2. Criar as tabelas

1. No Supabase, abra **SQL Editor → New query**.
2. Cole todo o conteúdo de `supabase/migrations/20261127000000_fundacao.sql` e clique em **Run**.
3. Confira em **Table Editor** que apareceram `areas`, `goals`, `projects`, `tasks`,
   `inbox_items` e as demais.

> Alternativa pela linha de comando: `npx supabase link --project-ref xxxx` e
> `npx supabase db push`.

## 3. Login com Google

O login usa um "cliente OAuth" do Google. É o mesmo projeto do Google Cloud que,
na Etapa 3, vai servir para o Google Calendar.

1. Entre em <https://console.cloud.google.com> com sua conta Google e crie o
   projeto **Duda OS**.
2. **APIs e serviços → Tela de consentimento OAuth** (Google Auth Platform):
   - Tipo de usuário: **Externo**. Nome do app: Duda OS. E-mail de suporte: o seu.
   - Escopos: só os padrão (`email`, `profile`, `openid`).
   - Em **Público**, clique em **Publicar app** (modo "Em produção"). Para uso
     pessoal não precisa de verificação; sem isso o login expira a cada 7 dias.
3. **Credenciais → Criar credenciais → ID do cliente OAuth**:
   - Tipo: **Aplicativo da Web**.
   - **URIs de redirecionamento autorizados**: `https://xxxx.supabase.co/auth/v1/callback`
     (troque `xxxx` pelo seu projeto; o endereço exato aparece no passo 4).
   - Anote o **ID do cliente** e a **Chave secreta do cliente**.
4. No Supabase: **Authentication → Sign In / Providers → Google**: ative, cole o
   ID e a chave secreta e salve.
5. No Supabase: **Authentication → URL Configuration**:
   - **Site URL**: o endereço da Cloudflare (passo 4), ex. `https://daily-growth-system.SEU-USUARIO.workers.dev`.
   - **Redirect URLs**: adicione (com os dois asteriscos no fim)
     - `https://daily-growth-system.SEU-USUARIO.workers.dev/**`
     - `http://localhost:3000/**` (para testar no computador)
6. Recomendado, já que o app é só seu: em **Authentication → Sign In / Providers**,
   desligue **Allow new users to sign up** só **depois** do seu primeiro login
   (antes disso ele bloquearia você também). Assim ninguém mais consegue criar conta.
7. Enquanto o app estiver em modo "Teste" no Google, adicione o seu e-mail em
   **Google Auth Platform → Público-alvo → Usuários de teste**. A publicação
   ("Em produção") exige a página de Branding completa e fica para a Etapa 3.

## 4. Publicar na Cloudflare

O app roda como um Worker da Cloudflare (adaptador OpenNext). A configuração
está em `wrangler.jsonc` e `open-next.config.ts`; o Worker se chama `daily-growth-system`.

1. Entre em <https://dash.cloudflare.com> e vá em **Workers e Pages → Criar →
   Importar um repositório** (Workers Builds). Conecte o GitHub e escolha
   `daily-growth-system`, branch `main`.
2. Configuração do build:
   - **Comando de build**: `npx opennextjs-cloudflare build`
   - **Comando de deploy**: `npx opennextjs-cloudflare deploy`
   - **Nome do projeto**: `daily-growth-system` (tem que ser igual ao `name` do `wrangler.jsonc`).
3. Em **Variáveis de build** (as `NEXT_PUBLIC_` entram no app na hora do build), cadastre:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://SEU-PROJETO.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` = o endereço final (ex. `https://daily-growth-system.SEU-USUARIO.workers.dev`)
4. Salve e faça o deploy. Cada push na `main` publica de novo sozinho. Se mudar
   uma variável depois, rode um novo build (**Deployments → Retry build**).
5. Volte ao passo 3.5 e coloque o endereço da Cloudflare como **Site URL** e nas
   **Redirect URLs** do Supabase (com `/**` no fim).

Testar a versão da Cloudflare no computador: crie `.env.local` com as variáveis e
rode `npm run preview`. Publicar direto do computador: `npx wrangler login` e
`npm run deploy`.

## 5. Instalar no celular e no computador

- **iPhone (Safari)**: abra o endereço, toque em **Compartilhar → Adicionar à Tela de Início**.
- **Android (Chrome)**: menu **⋮ → Instalar app**.
- **Computador (Chrome/Edge)**: ícone de instalar na barra de endereço.

Pronto quando: você abre o ícone Duda OS, entra com o Google e vê as telas vazias
e as suas 11 áreas em **Minha vida**.

---

## Rodar no computador (opcional)

```bash
npm install
cp .env.example .env.local   # cole a URL e a publishable key
npm run dev
```

Abra <http://localhost:3000>. O service worker (modo offline) só é ativado no
build de produção (`npm run build && npm start`).

## Problemas comuns

| Sintoma | Causa provável |
| --- | --- |
| Abre a tela "Falta ligar o banco de dados" | Variáveis do Supabase ausentes ou sem redeploy depois de cadastrá-las. |
| Erro `redirect_uri_mismatch` no Google | A URI do passo 3.3 não é exatamente `https://xxxx.supabase.co/auth/v1/callback`. |
| Volta para o login depois de escolher a conta | O endereço do app não está em **Redirect URLs** do Supabase (passo 3.5). A tela de login mostra o motivo exato devolvido pelo Supabase. |
| Depois do Google, abre `localhost:3000` | A **Site URL** do Supabase ainda está como `http://localhost:3000`. |
| "Minha vida" vazia | A migração do passo 2 foi aplicada depois do primeiro login. Apague seu usuário em **Authentication → Users** e entre de novo: o perfil e as áreas são recriados. |

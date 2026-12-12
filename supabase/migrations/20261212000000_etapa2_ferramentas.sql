-- =============================================================================
-- Duda OS · Etapa 2 (Ferramentas das abas e das áreas)
-- Finanças, biblioteca, conteúdo (Daily e outros), estudos, hábitos e
-- pipeline de contatos (patrocinadores da Glow, clientes da agência).
-- Pode ser executado mais de uma vez: só cria o que falta.
-- =============================================================================

-- Áreas ganham um "modelo", que decide a ferramenta especial da área.
alter table public.areas add column if not exists template text;
update public.areas set template = case
  when name ilike 'Carreira%' then 'carreira'
  when name ilike 'Estudos%' then 'estudos'
  when name ilike 'Daily%' then 'daily'
  when name ilike 'Glow%' then 'glow'
  when name ilike 'Agência%' or name ilike 'Agencia%' then 'agencia'
  when name ilike 'Finanças pessoais%' then 'financas_pessoais'
  when name ilike 'Finanças dos negócios%' then 'financas_negocios'
  when name ilike 'Saúde%' then 'saude'
  when name ilike 'Fé%' then 'fe'
  when name ilike 'Casa%' then 'casa'
  when name ilike 'Lazer%' then 'lazer'
  else 'geral' end
where template is null;

-- Contatos viram também um pipeline simples (negociação / cliente).
alter table public.contacts add column if not exists stage text
  check (stage is null or stage in ('prospect', 'conversa', 'proposta', 'fechado', 'ativo', 'perdido'));
alter table public.contacts add column if not exists amount numeric(12, 2);

-- Cria tabela + RLS + gatilho só se ainda não existir.
create or replace function public.ensure_owner_table(tbl text, ddl text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if to_regclass('public.' || tbl) is null then
    execute ddl;
    perform public.apply_owner_policies(tbl);
  end if;
end;
$$;
revoke execute on function public.ensure_owner_table(text, text) from public, anon, authenticated;

-- Finanças: um livro por contexto, sempre separados.
select public.ensure_owner_table('transactions', $ddl$
create table public.transactions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ledger       text not null default 'pessoal' check (ledger in ('pessoal', 'glow', 'agencia', 'daily')),
  kind         text not null check (kind in ('receita', 'despesa')),
  amount       numeric(12, 2) not null check (amount > 0),
  occurred_on  date not null default current_date,
  category     text,
  description  text,
  method       text,
  status       text not null default 'pago' check (status in ('pago', 'pendente')),
  is_recurring boolean not null default false,
  contact_id   uuid references public.contacts (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
)$ddl$);
create index if not exists transactions_ledger_date_idx on public.transactions (user_id, ledger, occurred_on desc) where deleted_at is null;

select public.ensure_owner_table('budgets', $ddl$
create table public.budgets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ledger     text not null default 'pessoal' check (ledger in ('pessoal', 'glow', 'agencia', 'daily')),
  category   text not null check (char_length(category) between 1 and 80),
  amount     numeric(12, 2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
)$ddl$);

-- Biblioteca: notas, links, cursos, protocolos, documentos, reflexões...
select public.ensure_owner_table('library_items', $ddl$
create table public.library_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id    uuid references public.areas (id) on delete set null,
  kind       text not null default 'nota'
             check (kind in ('nota', 'link', 'livro', 'curso', 'protocolo', 'modelo', 'documento', 'certificado', 'reflexao')),
  title      text not null check (char_length(title) between 1 and 300),
  body       text,
  url        text check (url is null or url ~* '^https?://'),
  status     text check (status is null or status in ('quero', 'em_andamento', 'concluido')),
  due_date   date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
)$ddl$);

-- Conteúdo: pipeline editorial (Daily, Glow, clientes da agência).
select public.ensure_owner_table('content_items', $ddl$
create table public.content_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  context     text not null default 'daily' check (context in ('daily', 'glow', 'agencia')),
  client      text,
  title       text not null check (char_length(title) between 1 and 300),
  pillar      text,
  format      text check (format is null or format in ('reels', 'carrossel', 'stories', 'post', 'video', 'live')),
  objective   text,
  status      text not null default 'ideia'
              check (status in ('ideia', 'selecionado', 'roteiro', 'gravacao', 'edicao', 'revisao', 'agendado', 'publicado')),
  publish_on  date,
  script      text,
  caption     text,
  partner     text,
  views       integer,
  likes       integer,
  saves       integer,
  shares      integer,
  learnings   text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
)$ddl$);

-- Estudos: aulas, questões, revisões e simulados por tema.
select public.ensure_owner_table('study_logs', $ddl$
create table public.study_logs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject        text not null check (char_length(subject) between 1 and 120),
  topic          text,
  kind           text not null default 'questoes' check (kind in ('aula', 'questoes', 'revisao', 'simulado')),
  studied_on     date not null default current_date,
  minutes        integer check (minutes is null or minutes > 0),
  questions      integer check (questions is null or questions >= 0),
  correct        integer check (correct is null or correct >= 0),
  next_review_on date,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  constraint study_logs_correct_le check (correct is null or questions is null or correct <= questions)
)$ddl$);

-- Hábitos simples e flexíveis (saúde, rotina, fé).
select public.ensure_owner_table('habits', $ddl$
create table public.habits (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id         uuid references public.areas (id) on delete set null,
  title           text not null check (char_length(title) between 1 and 120),
  target_per_week smallint not null default 3 check (target_per_week between 1 and 7),
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz
)$ddl$);

select public.ensure_owner_table('habit_logs', $ddl$
create table public.habit_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id   uuid not null references public.habits (id) on delete cascade,
  done_on    date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (habit_id, done_on)
)$ddl$);

-- Novas contas já nascem com o modelo de cada área.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'));

  insert into public.areas (user_id, name, icon, color, position, is_private, template) values
    (new.id, 'Carreira médica e trabalho',   '🩺', '#2f6f8f', 1,  false, 'carreira'),
    (new.id, 'Estudos e residência',         '📚', '#3d5a99', 2,  false, 'estudos'),
    (new.id, 'Daily / marca pessoal',        '📱', '#b0466e', 3,  false, 'daily'),
    (new.id, 'Glow Girls',                   '✨', '#c0628a', 4,  false, 'glow'),
    (new.id, 'Agência de marketing médico',  '💼', '#6b4fa3', 5,  false, 'agencia'),
    (new.id, 'Finanças pessoais',            '💰', '#3f8a5c', 6,  false, 'financas_pessoais'),
    (new.id, 'Finanças dos negócios',        '📊', '#2e7a6d', 7,  false, 'financas_negocios'),
    (new.id, 'Saúde e rotina',               '🌿', '#5d8a3a', 8,  false, 'saude'),
    (new.id, 'Fé e vida espiritual',         '🕊️', '#8a6d3b', 9,  true,  'fe'),
    (new.id, 'Casa, família e vida pessoal', '🏡', '#a0603a', 10, false, 'casa'),
    (new.id, 'Lazer e experiências',         '🌅', '#c07a2c', 11, false, 'lazer');

  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

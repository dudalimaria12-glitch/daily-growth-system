-- =============================================================================
-- Duda OS · Etapa 1 (Fundação)
-- Núcleo do banco: perfil, áreas da vida, metas, projetos, tarefas, Inbox,
-- rotinas, revisões, contatos, tags e links.
--
-- Regras comuns a todas as tabelas:
--   * id uuid, user_id (dona do registro), created_at, updated_at, deleted_at
--     (deleted_at = lixeira; nada é apagado de verdade pelo app).
--   * Segurança por linha (RLS): cada pessoa só lê e grava os próprios dados.
--   * Status e tipos são texto com CHECK, para evoluir sem migrações de enum.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Funções utilitárias
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Cria o gatilho de updated_at e as políticas de RLS padrão de uma tabela.
create or replace function public.apply_owner_policies(tbl text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  execute format('alter table public.%I enable row level security', tbl);
  execute format(
    'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
    tbl || '_set_updated_at', tbl);
  execute format(
    'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
    tbl || '_select_own', tbl);
  execute format(
    'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
    tbl || '_insert_own', tbl);
  execute format(
    'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
    tbl || '_update_own', tbl);
  execute format(
    'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
    tbl || '_delete_own', tbl);
  execute format('create index %I on public.%I (user_id)', tbl || '_user_id_idx', tbl);
end;
$$;

-- -----------------------------------------------------------------------------
-- Perfil
-- -----------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  display_name text,
  timezone    text not null default 'America/Fortaleza',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
select public.apply_owner_policies('profiles');

-- -----------------------------------------------------------------------------
-- Áreas da vida
-- -----------------------------------------------------------------------------
create table public.areas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  icon        text,
  color       text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  position    integer not null default 0,
  is_private  boolean not null default false,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
select public.apply_owner_policies('areas');

-- -----------------------------------------------------------------------------
-- Metas
-- -----------------------------------------------------------------------------
create table public.goals (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id        uuid references public.areas (id) on delete set null,
  parent_goal_id uuid references public.goals (id) on delete set null,
  title          text not null check (char_length(title) between 1 and 300),
  horizon        text not null default 'ano' check (horizon in ('ano', 'trimestre', 'mes')),
  period_start   date,
  why_it_matters text,
  success_measure text,
  obstacles      text,
  reward         text,
  next_step      text,
  progress       smallint not null default 0 check (progress between 0 and 100),
  status         text not null default 'ativa'
                 check (status in ('ideia', 'ativa', 'pausada', 'concluida', 'abandonada')),
  due_date       date,
  notion_url     text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
select public.apply_owner_policies('goals');
create index goals_area_idx on public.goals (area_id);

-- -----------------------------------------------------------------------------
-- Projetos
-- -----------------------------------------------------------------------------
create table public.projects (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id     uuid references public.areas (id) on delete set null,
  goal_id     uuid references public.goals (id) on delete set null,
  title       text not null check (char_length(title) between 1 and 300),
  outcome     text,
  status      text not null default 'ativo'
              check (status in ('planejado', 'ativo', 'pausado', 'concluido', 'cancelado')),
  due_date    date,
  notes       text,
  notion_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
select public.apply_owner_policies('projects');
create index projects_area_idx on public.projects (area_id);
create index projects_goal_idx on public.projects (goal_id);

-- -----------------------------------------------------------------------------
-- Contatos (pessoas e marcas; usados em tarefas "aguardando")
-- -----------------------------------------------------------------------------
create table public.contacts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 200),
  kind          text not null default 'pessoa' check (kind in ('pessoa', 'marca', 'empresa')),
  context       text check (context in ('daily', 'glow', 'agencia', 'medicina', 'pessoal')),
  whatsapp      text,
  email         text,
  instagram     text,
  last_contact_at date,
  next_step     text,
  notes         text,
  notion_url    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);
select public.apply_owner_policies('contacts');

-- -----------------------------------------------------------------------------
-- Rotinas (geram tarefas a partir da Etapa 2)
-- -----------------------------------------------------------------------------
create table public.routines (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id        uuid references public.areas (id) on delete set null,
  title          text not null check (char_length(title) between 1 and 300),
  recurrence     text not null,             -- regra RRULE (RFC 5545), ex.: FREQ=WEEKLY;BYDAY=MO
  energy         text check (energy in ('leve', 'pesada')),
  duration_min   integer check (duration_min > 0),
  is_active      boolean not null default true,
  last_generated_on date,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
select public.apply_owner_policies('routines');

-- -----------------------------------------------------------------------------
-- Tarefas
-- -----------------------------------------------------------------------------
create table public.tasks (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id          uuid references public.areas (id) on delete set null,
  project_id       uuid references public.projects (id) on delete set null,
  goal_id          uuid references public.goals (id) on delete set null,
  routine_id       uuid references public.routines (id) on delete set null,
  parent_task_id   uuid references public.tasks (id) on delete cascade,
  waiting_contact_id uuid references public.contacts (id) on delete set null,
  title            text not null check (char_length(title) between 1 and 500),
  description      text,
  status           text not null default 'proxima'
                   check (status in ('inbox', 'proxima', 'em_andamento', 'aguardando', 'concluida', 'arquivada')),
  priority         smallint not null default 2 check (priority between 1 and 4), -- 1 = alta
  due_date         date,
  starts_at        timestamptz,
  ends_at          timestamptz,
  estimate_min     integer check (estimate_min > 0),
  energy           text check (energy in ('leve', 'pesada')),
  top3_on          date,                    -- dia em que a tarefa é Top 3
  waiting_for      text,                    -- texto livre quando não há contato
  follow_up_on     date,
  completed_at     timestamptz,
  position         integer not null default 0,
  calendar_event_id text,                  -- id do evento no Google (Etapa 3)
  notion_url       text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz,
  constraint tasks_time_order check (ends_at is null or starts_at is null or ends_at > starts_at)
);
select public.apply_owner_policies('tasks');
create index tasks_status_due_idx on public.tasks (user_id, status, due_date) where deleted_at is null;
create index tasks_top3_idx on public.tasks (user_id, top3_on) where top3_on is not null;
create index tasks_project_idx on public.tasks (project_id);
create index tasks_goal_idx on public.tasks (goal_id);
create index tasks_area_idx on public.tasks (area_id);
create index tasks_parent_idx on public.tasks (parent_task_id);

-- -----------------------------------------------------------------------------
-- Inbox universal
-- -----------------------------------------------------------------------------
create table public.inbox_items (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body           text not null check (char_length(body) between 1 and 5000),
  kind           text check (kind in ('tarefa', 'ideia', 'meta', 'lembrete', 'pesquisa', 'despesa', 'contato', 'referencia')),
  source         text not null default 'app' check (source in ('app', 'notion', 'api')),
  processed_at   timestamptz,
  result_table   text,                     -- ex.: 'tasks'
  result_id      uuid,
  notion_url     text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
select public.apply_owner_policies('inbox_items');
create index inbox_open_idx on public.inbox_items (user_id, created_at desc) where processed_at is null and deleted_at is null;

-- -----------------------------------------------------------------------------
-- Revisões (diária, semanal, mensal, anual)
-- -----------------------------------------------------------------------------
create table public.reviews (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id     uuid references public.areas (id) on delete set null,
  kind        text not null check (kind in ('diaria', 'semanal', 'mensal', 'anual')),
  review_date date not null default current_date,
  answers     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
select public.apply_owner_policies('reviews');

-- -----------------------------------------------------------------------------
-- Tags (opcionais) e links para qualquer registro
-- -----------------------------------------------------------------------------
create table public.tags (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 50),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  unique (user_id, name)
);
select public.apply_owner_policies('tags');

create table public.taggings (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tag_id       uuid not null references public.tags (id) on delete cascade,
  record_table text not null,
  record_id    uuid not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  unique (tag_id, record_table, record_id)
);
select public.apply_owner_policies('taggings');
create index taggings_record_idx on public.taggings (record_table, record_id);

create table public.links (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  record_table text not null,
  record_id    uuid not null,
  url          text not null check (url ~* '^https?://'),
  title        text,
  kind         text check (kind in ('canva', 'drive', 'pdf', 'site', 'outro')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);
select public.apply_owner_policies('links');
create index links_record_idx on public.links (record_table, record_id);

-- -----------------------------------------------------------------------------
-- Primeiro login: cria o perfil e as 11 áreas do Documento Mestre (seção 6)
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'));

  insert into public.areas (user_id, name, icon, color, position, is_private) values
    (new.id, 'Carreira médica e trabalho',   '🩺', '#2f6f8f', 1,  false),
    (new.id, 'Estudos e residência',         '📚', '#3d5a99', 2,  false),
    (new.id, 'Daily / marca pessoal',        '📱', '#b0466e', 3,  false),
    (new.id, 'Glow Girls',                   '✨', '#c0628a', 4,  false),
    (new.id, 'Agência de marketing médico',  '💼', '#6b4fa3', 5,  false),
    (new.id, 'Finanças pessoais',            '💰', '#3f8a5c', 6,  false),
    (new.id, 'Finanças dos negócios',        '📊', '#2e7a6d', 7,  false),
    (new.id, 'Saúde e rotina',               '🌿', '#5d8a3a', 8,  false),
    (new.id, 'Fé e vida espiritual',         '🕊️', '#8a6d3b', 9,  true),
    (new.id, 'Casa, família e vida pessoal', '🏡', '#a0603a', 10, false),
    (new.id, 'Lazer e experiências',         '🌅', '#c07a2c', 11, false);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Funções internas não precisam ser chamadas pela API.
revoke execute on function public.apply_owner_policies(text) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

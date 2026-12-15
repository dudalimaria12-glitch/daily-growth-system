-- =============================================================================
-- Duda OS · Google Agenda (sincronização) e Rotinas (tarefas que se repetem)
-- Pode ser executado mais de uma vez: só cria o que falta.
-- =============================================================================

-- Conexão com o Google Agenda: uma por usuária.
-- O refresh_token só funciona junto com o "client secret" do app, que fica
-- guardado como segredo no Worker da Cloudflare (nunca no banco).
select public.ensure_owner_table('google_connections', $ddl$
create table public.google_connections (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() unique references auth.users (id) on delete cascade,
  google_email       text,
  refresh_token      text not null,
  access_token       text,
  access_expires_at  timestamptz,
  calendar_ids       text[] not null default '{primary}',   -- agendas mostradas no Duda OS
  push_calendar_id   text not null default 'primary',       -- agenda que recebe os compromissos do Duda OS
  push_enabled       boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  deleted_at         timestamptz
)$ddl$);

-- Rotinas: horário opcional e dias de antecedência gerados.
alter table public.routines add column if not exists start_time time;
alter table public.routines add column if not exists end_time time;
alter table public.routines add column if not exists notes text;

-- Uma tarefa por rotina e por dia (evita duplicar quando duas telas geram ao mesmo tempo).
create unique index if not exists tasks_routine_day_uidx on public.tasks (routine_id, due_date);
create index if not exists tasks_calendar_event_idx on public.tasks (calendar_event_id) where calendar_event_id is not null;

grant select, insert, update, delete on public.google_connections to authenticated;
grant select, insert, update, delete on public.routines to authenticated;

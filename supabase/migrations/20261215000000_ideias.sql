-- =============================================================================
-- Duda OS · Ideias (aba de ideias faladas em áudio e organizadas pela IA)
-- Cada gravação (ou texto) vira uma ou mais ideias com título, resumo,
-- categoria, tags e próximo passo. A transcrição original fica guardada.
-- Pode ser executado mais de uma vez: só cria o que falta.
-- =============================================================================

select public.ensure_owner_table('ideas', $ddl$
create table public.ideas (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  capture_id      uuid not null default gen_random_uuid(),
  source          text not null default 'voz' check (source in ('voz', 'texto')),
  title           text not null check (char_length(title) between 1 and 200),
  summary         text check (summary is null or char_length(summary) <= 5000),
  kind            text not null default 'ideia'
                  check (kind in ('ideia', 'tarefa', 'lembrete', 'reflexao', 'pergunta')),
  category        text not null default 'outro'
                  check (category in ('daily', 'glow', 'agencia', 'estudos', 'carreira', 'financas', 'saude', 'fe', 'casa', 'lazer', 'pessoal', 'outro')),
  tags            text[] not null default '{}',
  next_step       text check (next_step is null or char_length(next_step) <= 500),
  transcript      text check (transcript is null or char_length(transcript) <= 50000),
  starred         boolean not null default false,
  converted_table text,
  converted_id    uuid,
  archived_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz
)$ddl$);
create index if not exists ideas_open_idx on public.ideas (user_id, created_at desc) where deleted_at is null and archived_at is null;

-- Garante o acesso da usuária logada (o RLS limita às próprias linhas).
grant select, insert, update, delete on public.ideas to authenticated;

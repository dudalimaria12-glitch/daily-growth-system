-- =============================================================================
-- Duda OS · Wishlist (Finanças)
-- Desejos de compra separados em curto prazo (até ~12 meses) e longo prazo.
-- Cada item tem preço, quanto já foi guardado, prioridade e data-alvo.
-- Ao marcar como comprado, o app pode lançar a despesa no livro do item.
-- Pode ser executado mais de uma vez: só cria o que falta.
-- =============================================================================

select public.ensure_owner_table('wishlist_items', $ddl$
create table public.wishlist_items (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ledger       text not null default 'pessoal' check (ledger in ('pessoal', 'glow', 'agencia', 'daily')),
  horizon      text not null default 'curto' check (horizon in ('curto', 'longo')),
  title        text not null check (char_length(title) between 1 and 200),
  price        numeric(12, 2) check (price is null or price > 0),
  saved        numeric(12, 2) not null default 0 check (saved >= 0),
  priority     smallint not null default 2 check (priority between 1 and 3),
  url          text check (url is null or url ~* '^https?://'),
  notes        text check (notes is null or char_length(notes) <= 2000),
  target_date  date,
  purchased_at date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
)$ddl$);
create index if not exists wishlist_items_open_idx on public.wishlist_items (user_id, ledger, horizon, priority) where deleted_at is null;

-- Garante o acesso da usuária logada (o RLS limita às próprias linhas).
grant select, insert, update, delete on public.wishlist_items to authenticated;

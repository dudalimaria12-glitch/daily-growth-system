-- =============================================================================
-- Duda OS · Contas e dívidas (Finanças)
-- Gastos fixos (contas que se repetem todo mês, com dia de vencimento) e
-- dívidas (saldo devedor, parcelas, juros). Cada pagamento vira um lançamento
-- em `transactions`, ligado à conta fixa (bill_id) ou à dívida (debt_id).
-- Pode ser executado mais de uma vez: só cria o que falta.
-- =============================================================================

select public.ensure_owner_table('fixed_bills', $ddl$
create table public.fixed_bills (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ledger     text not null default 'pessoal' check (ledger in ('pessoal', 'glow', 'agencia', 'daily')),
  title      text not null check (char_length(title) between 1 and 120),
  amount     numeric(12, 2) not null check (amount > 0),
  due_day    smallint not null default 10 check (due_day between 1 and 31),
  category   text check (category is null or char_length(category) <= 80),
  method     text check (method is null or char_length(method) <= 80),
  notes      text check (notes is null or char_length(notes) <= 1000),
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
)$ddl$);
create index if not exists fixed_bills_ledger_idx on public.fixed_bills (user_id, ledger, due_day) where deleted_at is null;

select public.ensure_owner_table('debts', $ddl$
create table public.debts (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ledger             text not null default 'pessoal' check (ledger in ('pessoal', 'glow', 'agencia', 'daily')),
  title              text not null check (char_length(title) between 1 and 120),
  kind               text not null default 'outro'
                     check (kind in ('cartao', 'emprestimo', 'financiamento', 'parcelamento', 'pessoa', 'outro')),
  creditor           text check (creditor is null or char_length(creditor) <= 120),
  original_amount    numeric(12, 2) check (original_amount is null or original_amount > 0),
  balance            numeric(12, 2) not null default 0 check (balance >= 0),
  installment_amount numeric(12, 2) check (installment_amount is null or installment_amount > 0),
  installments_total smallint check (installments_total is null or installments_total between 1 and 600),
  installments_paid  smallint not null default 0 check (installments_paid >= 0),
  due_day            smallint check (due_day is null or due_day between 1 and 31),
  interest_rate      numeric(6, 3) check (interest_rate is null or interest_rate >= 0),
  notes              text check (notes is null or char_length(notes) <= 1000),
  settled_at         date,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  deleted_at         timestamptz
)$ddl$);
create index if not exists debts_ledger_idx on public.debts (user_id, ledger) where deleted_at is null;

-- Cada pagamento lançado sabe de qual conta fixa ou dívida veio.
alter table public.transactions add column if not exists bill_id uuid references public.fixed_bills (id) on delete set null;
alter table public.transactions add column if not exists debt_id uuid references public.debts (id) on delete set null;
create index if not exists transactions_bill_idx on public.transactions (bill_id, occurred_on) where bill_id is not null and deleted_at is null;
create index if not exists transactions_debt_idx on public.transactions (debt_id) where debt_id is not null and deleted_at is null;

-- Garante o acesso da usuária logada (o RLS limita às próprias linhas).
grant select, insert, update, delete on public.fixed_bills to authenticated;
grant select, insert, update, delete on public.debts to authenticated;

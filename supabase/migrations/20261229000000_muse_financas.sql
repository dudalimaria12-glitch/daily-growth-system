-- =============================================================================
-- Duda OS · Finanças na conexão do Muse
-- Funções que o Muse usa para ler e mexer nos lançamentos, com a mesma chave dos
-- Afazeres (assistant_auth). Um gasto fixo é uma linha de fixed_bills, a mesma da
-- tela Contas: aparece todo mês como "previsto" até virar lançamento ou ser
-- encerrado (active = false). Excluir é sempre reversível (deleted_at/active).
-- Rode depois de 20261228000000_assistente_muse.sql. Pode ser executado mais de
-- uma vez.
-- =============================================================================

-- Primeiro dia em que o gasto fixo vale. Vazio = sem início definido (contas antigas).
alter table public.fixed_bills add column if not exists starts_on date;

-- Vencimento no mês, respeitando meses curtos (dia 31 em fevereiro vira 28/29).
create or replace function public.assistant_due_date(p_month date, p_day integer)
returns date
language sql
immutable
set search_path = ''
as $$
  select least(date_trunc('month', p_month)::date + p_day - 1,
               (date_trunc('month', p_month) + interval '1 month - 1 day')::date);
$$;

create or replace function public.assistant_txn_json(t public.transactions)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', t.id, 'descricao', t.description, 'valor', t.amount, 'data', t.occurred_on,
    'livro', t.ledger, 'categoria', t.category, 'tipo', t.kind, 'status', t.status,
    'recorrente', t.is_recurring or t.bill_id is not null, 'recorrente_id', t.bill_id);
$$;

-- Gasto fixo no formato de lançamento. O id é o do próprio gasto fixo.
create or replace function public.assistant_bill_json(b public.fixed_bills, p_due date)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', b.id, 'descricao', b.title, 'valor', b.amount, 'data', p_due,
    'livro', b.ledger, 'categoria', coalesce(b.category, 'Contas fixas'), 'tipo', 'despesa',
    'status', case when b.active then 'previsto' else 'encerrado' end,
    'recorrente', true, 'recorrente_id', b.id, 'dia_vencimento', b.due_day);
$$;

-- Gastos fixos que valem no mês e ainda não viraram lançamento.
create or replace function public.assistant_open_bills(p_user uuid, p_month date)
returns setof public.fixed_bills
language sql
stable
security definer
set search_path = ''
as $$
  select b.*
    from public.fixed_bills b
   where b.user_id = p_user and b.active and b.deleted_at is null
     and case when b.starts_on is not null
              then public.assistant_due_date(p_month, b.due_day) >= b.starts_on
              else date_trunc('month', p_month)::date >= date_trunc('month', b.created_at at time zone 'America/Fortaleza')::date
         end
     and not exists (
       select 1 from public.transactions t
        where t.bill_id = b.id and t.deleted_at is null
          and t.occurred_on >= date_trunc('month', p_month)::date
          and t.occurred_on < (date_trunc('month', p_month) + interval '1 month')::date);
$$;

create or replace function public.assistant_list_transactions(p_key text, p_month date default null, p_ledger text default null, p_kind text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.assistant_keys := public.assistant_auth(p_key);
  today date := (now() at time zone 'America/Fortaleza')::date;
  v_first date := date_trunc('month', coalesce(p_month, today))::date;
  items jsonb;
  total integer;
begin
  with matching as (
    select public.assistant_txn_json(t) as item, t.occurred_on as due, t.created_at
      from public.transactions t
     where t.user_id = k.user_id and t.deleted_at is null
       and t.occurred_on >= v_first and t.occurred_on < (v_first + interval '1 month')::date
       and (p_ledger is null or t.ledger = p_ledger)
       and (p_kind is null or t.kind = p_kind)
    union all
    select public.assistant_bill_json(b, public.assistant_due_date(v_first, b.due_day)),
           public.assistant_due_date(v_first, b.due_day), b.created_at
      from public.assistant_open_bills(k.user_id, v_first) b
     where (p_ledger is null or b.ledger = p_ledger)
       and (p_kind is null or p_kind = 'despesa')
  )
  select (select count(*) from matching),
         (select coalesce(jsonb_agg(p.item order by p.due desc, p.created_at desc), '[]'::jsonb)
            from (select * from matching order by due desc, created_at desc limit 200) p)
    into total, items;
  return jsonb_build_object('hoje', today, 'mes', to_char(v_first, 'YYYY-MM'), 'total', total, 'lancamentos', items);
end;
$$;

-- p_entry: {descricao, valor, data, livro, categoria, tipo, status, recorrente, dia_vencimento}
create or replace function public.assistant_add_transaction(p_key text, p_entry jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.assistant_keys := public.assistant_auth(p_key);
  today date := (now() at time zone 'America/Fortaleza')::date;
  v_date date := coalesce((p_entry ->> 'data')::date, today);
  v_kind text := p_entry ->> 'tipo';
  v_ledger text := coalesce(p_entry ->> 'livro', 'pessoal');
  v_status text := coalesce(p_entry ->> 'status', case when v_date > today then 'pendente' else 'pago' end);
  v_recurring boolean := coalesce((p_entry ->> 'recorrente')::boolean, false);
  b public.fixed_bills;
  t public.transactions;
  v_due date;
begin
  if v_recurring and v_kind = 'despesa' then
    select * into b from public.fixed_bills x
     where x.user_id = k.user_id and x.ledger = v_ledger and x.active and x.deleted_at is null
       and lower(x.title) = lower(p_entry ->> 'descricao')
     order by x.created_at limit 1;
    if found then
      v_due := public.assistant_due_date(today, b.due_day);
      return jsonb_build_object('ja_existia', true, 'lancamento', public.assistant_bill_json(b, v_due));
    end if;
    insert into public.fixed_bills (user_id, ledger, title, amount, due_day, category, starts_on)
    values (k.user_id, v_ledger, p_entry ->> 'descricao', (p_entry ->> 'valor')::numeric,
            coalesce((p_entry ->> 'dia_vencimento')::smallint, extract(day from v_date)::smallint),
            p_entry ->> 'categoria', v_date)
    returning * into b;
    -- Só lança o mês quando ela disse que já pagou; senão ele aparece como previsto.
    if p_entry ->> 'status' is distinct from 'pago' then
      v_due := public.assistant_due_date(v_date, b.due_day);
      if v_due < v_date then
        v_due := public.assistant_due_date((date_trunc('month', v_date) + interval '1 month')::date, b.due_day);
      end if;
      return jsonb_build_object('ja_existia', false, 'lancamento', public.assistant_bill_json(b, v_due));
    end if;
  else
    -- O assistente pode repetir um pedido que demorou: não duplica em 2 minutos.
    select * into t from public.transactions x
     where x.user_id = k.user_id and x.deleted_at is null and x.ledger = v_ledger and x.kind = v_kind
       and x.amount = (p_entry ->> 'valor')::numeric and x.occurred_on = v_date
       and x.description = p_entry ->> 'descricao'
       and x.created_at > now() - interval '2 minutes'
     limit 1;
    if found then
      return jsonb_build_object('ja_existia', true, 'lancamento', public.assistant_txn_json(t));
    end if;
  end if;

  insert into public.transactions (user_id, ledger, kind, amount, occurred_on, category, description, status, is_recurring, bill_id)
  values (k.user_id, v_ledger, v_kind, (p_entry ->> 'valor')::numeric, v_date,
          coalesce(p_entry ->> 'categoria', case when b.id is not null then 'Contas fixas' end),
          p_entry ->> 'descricao', v_status, v_recurring, b.id)
  returning * into t;
  return jsonb_build_object('ja_existia', false, 'lancamento', public.assistant_txn_json(t));
end;
$$;

-- p_id é de um lançamento ou de um gasto fixo. Com o id do gasto fixo:
--   · com p_month, data ou status: muda só aquele mês (cria o lançamento se faltar);
--   · sem eles: muda o gasto fixo daqui para frente. O que já foi lançado não muda.
create or replace function public.assistant_update_transaction(p_key text, p_id uuid, p_patch jsonb, p_month date default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.assistant_keys := public.assistant_auth(p_key);
  today date := (now() at time zone 'America/Fortaleza')::date;
  t public.transactions;
  b public.fixed_bills;
  v_first date;
  v_due date;
begin
  select * into t from public.transactions x
   where x.id = p_id and x.user_id = k.user_id and x.deleted_at is null for update;

  if not found then
    select * into b from public.fixed_bills x
     where x.id = p_id and x.user_id = k.user_id and x.active and x.deleted_at is null for update;
    if not found then
      raise exception 'assistant_txn_not_found' using errcode = 'P0002';
    end if;
    if p_patch ? 'tipo' then raise exception 'assistant_bill_fixed_fields'; end if;

    if p_month is null and not (p_patch ? 'data') and not (p_patch ? 'status') then
      -- Meses já lançados ficariam em outro livro: nesse caso, encerrar e criar de novo.
      if p_patch ->> 'livro' <> b.ledger
         and exists (select 1 from public.transactions x where x.bill_id = b.id and x.deleted_at is null) then
        raise exception 'assistant_bill_ledger';
      end if;
      update public.fixed_bills x
         set title = coalesce(p_patch ->> 'descricao', x.title),
             amount = coalesce((p_patch ->> 'valor')::numeric, x.amount),
             due_day = coalesce((p_patch ->> 'dia_vencimento')::smallint, x.due_day),
             ledger = coalesce(p_patch ->> 'livro', x.ledger),
             category = case when p_patch ? 'categoria' then p_patch ->> 'categoria' else x.category end
       where x.id = b.id
      returning * into b;
      return jsonb_build_object('alcance', 'todos_os_meses',
        'lancamento', public.assistant_bill_json(b, public.assistant_due_date(today, b.due_day)));
    end if;

    v_first := date_trunc('month', coalesce(p_month, (p_patch ->> 'data')::date, today))::date;
    select * into t from public.transactions x
     where x.bill_id = b.id and x.deleted_at is null
       and x.occurred_on >= v_first and x.occurred_on < (v_first + interval '1 month')::date
     order by x.status, x.created_at limit 1 for update;
    if not found then
      v_due := public.assistant_due_date(v_first, b.due_day);
      -- Pagou antes do vencimento, no mesmo mês: vale o dia de hoje.
      if p_patch ->> 'status' = 'pago' and today >= v_first and today < v_due then v_due := today; end if;
      insert into public.transactions (user_id, ledger, kind, amount, occurred_on, category, description, method, status, is_recurring, bill_id)
      values (k.user_id, b.ledger, 'despesa', b.amount, v_due, coalesce(b.category, 'Contas fixas'), b.title, b.method, 'pendente', true, b.id)
      returning * into t;
    end if;
  elsif p_month is not null then
    raise exception 'assistant_month_only_for_bill';
  end if;

  if p_patch ? 'dia_vencimento' then raise exception 'assistant_due_day_only_for_bill'; end if;
  if t.debt_id is not null and p_patch ?| array['valor', 'tipo', 'livro', 'status'] then
    raise exception 'assistant_debt_payment';
  end if;
  if t.bill_id is not null then
    if p_patch ?| array['tipo', 'livro'] then raise exception 'assistant_bill_fixed_fields'; end if;
    -- O mês do lançamento é o que marca a conta como resolvida: não pode mudar.
    if date_trunc('month', (p_patch ->> 'data')::date) <> date_trunc('month', t.occurred_on) then
      raise exception 'assistant_bill_other_month';
    end if;
  end if;

  update public.transactions x
     set description = coalesce(p_patch ->> 'descricao', x.description),
         amount = coalesce((p_patch ->> 'valor')::numeric, x.amount),
         occurred_on = coalesce((p_patch ->> 'data')::date, x.occurred_on),
         ledger = coalesce(p_patch ->> 'livro', x.ledger),
         category = case when p_patch ? 'categoria' then p_patch ->> 'categoria' else x.category end,
         kind = coalesce(p_patch ->> 'tipo', x.kind),
         status = coalesce(p_patch ->> 'status', x.status)
   where x.id = t.id
  returning * into t;
  return jsonb_build_object('alcance', 'so_este', 'lancamento', public.assistant_txn_json(t));
end;
$$;

-- Lançamento: tira das contas (deleted_at). Gasto fixo: encerra, sem mexer no que já foi lançado.
create or replace function public.assistant_delete_transaction(p_key text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.assistant_keys := public.assistant_auth(p_key);
  t public.transactions;
  b public.fixed_bills;
begin
  select * into t from public.transactions x
   where x.id = p_id and x.user_id = k.user_id and x.deleted_at is null for update;
  if found then
    if t.debt_id is not null then raise exception 'assistant_debt_payment'; end if;
    update public.transactions x set deleted_at = now() where x.id = t.id;
    return jsonb_build_object('resultado', 'excluido', 'lancamento', public.assistant_txn_json(t),
      'gasto_fixo_continua', exists (select 1 from public.fixed_bills x where x.id = t.bill_id and x.active and x.deleted_at is null));
  end if;

  update public.fixed_bills x set active = false
   where x.id = p_id and x.user_id = k.user_id and x.deleted_at is null
  returning * into b;
  if b.id is null then
    raise exception 'assistant_txn_not_found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('resultado', 'gasto_fixo_encerrado',
    'lancamento', public.assistant_bill_json(b, null),
    'pendentes_ja_lancados', (select coalesce(jsonb_agg(public.assistant_txn_json(x) order by x.occurred_on), '[]'::jsonb)
       from public.transactions x where x.bill_id = b.id and x.status = 'pendente' and x.deleted_at is null));
end;
$$;

-- Somas do mês por livro. O imposto é calculado no app (src/lib/finance/tax.ts),
-- a partir das receitas pessoais por categoria e do perfil financeiro dela.
create or replace function public.assistant_finance_summary(p_key text, p_month date default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.assistant_keys := public.assistant_auth(p_key);
  v_first date := date_trunc('month', coalesce(p_month, (now() at time zone 'America/Fortaleza')::date))::date;
  v_books jsonb;
  v_income jsonb;
begin
  with txns as (
    select * from public.transactions t
     where t.user_id = k.user_id and t.deleted_at is null
       and t.occurred_on >= v_first and t.occurred_on < (v_first + interval '1 month')::date
  ), bills as (
    select ledger, sum(amount) as amount from public.assistant_open_bills(k.user_id, v_first) group by ledger
  ), books as (
    select l.ledger, l.pos,
           coalesce(sum(t.amount) filter (where t.kind = 'receita' and t.status = 'pago'), 0) as recebido,
           coalesce(sum(t.amount) filter (where t.kind = 'receita' and t.status = 'pendente'), 0) as a_receber,
           coalesce(sum(t.amount) filter (where t.kind = 'despesa' and t.status = 'pago'), 0) as pago,
           coalesce(sum(t.amount) filter (where t.kind = 'despesa' and t.status = 'pendente'), 0) as a_pagar
      from unnest(array['pessoal', 'glow', 'agencia', 'daily']) with ordinality as l (ledger, pos)
      left join txns t on t.ledger = l.ledger
     group by l.ledger, l.pos
  )
  select (select jsonb_agg(jsonb_build_object('livro', b.ledger, 'recebido', b.recebido, 'a_receber', b.a_receber,
                   'pago', b.pago, 'a_pagar', b.a_pagar, 'fixos_previstos', coalesce(f.amount, 0)) order by b.pos)
            from books b left join bills f on f.ledger = b.ledger),
         (select coalesce(jsonb_agg(jsonb_build_object('category', c.category, 'amount', c.amount)), '[]'::jsonb)
            from (select category, sum(amount) as amount from txns
                   where ledger = 'pessoal' and kind = 'receita' group by category) c)
    into v_books, v_income;
  return jsonb_build_object('mes', to_char(v_first, 'YYYY-MM'), 'livros', v_books, 'receitas_pessoais', v_income,
    'perfil', (select u.raw_user_meta_data -> 'finance_profile' from auth.users u where u.id = k.user_id));
end;
$$;

-- Funções nascem abertas a todos: fecha tudo e libera só as cinco que pedem a chave.
revoke execute on function public.assistant_due_date(date, integer) from public, anon, authenticated;
revoke execute on function public.assistant_txn_json(public.transactions) from public, anon, authenticated;
revoke execute on function public.assistant_bill_json(public.fixed_bills, date) from public, anon, authenticated;
revoke execute on function public.assistant_open_bills(uuid, date) from public, anon, authenticated;
revoke execute on function public.assistant_list_transactions(text, date, text, text) from public, authenticated;
revoke execute on function public.assistant_add_transaction(text, jsonb) from public, authenticated;
revoke execute on function public.assistant_update_transaction(text, uuid, jsonb, date) from public, authenticated;
revoke execute on function public.assistant_delete_transaction(text, uuid) from public, authenticated;
revoke execute on function public.assistant_finance_summary(text, date) from public, authenticated;
grant execute on function public.assistant_list_transactions(text, date, text, text) to anon;
grant execute on function public.assistant_add_transaction(text, jsonb) to anon;
grant execute on function public.assistant_update_transaction(text, uuid, jsonb, date) to anon;
grant execute on function public.assistant_delete_transaction(text, uuid) to anon;
grant execute on function public.assistant_finance_summary(text, date) to anon;

-- A API do Supabase precisa reler as funções novas.
notify pgrst, 'reload schema';

-- =============================================================================
-- Duda OS · Assistente externo (Muse) nos Afazeres
-- O Muse não faz login: ele manda uma chave secreta. Estas funções conferem a
-- chave e só mexem em tarefas da dona dela. Não existe função para apagar, e
-- nada fora de "tasks" (finanças, metas, contatos…) é exposto.
-- Pode ser executado mais de uma vez: só cria o que falta.
-- =============================================================================

-- Uma chave por usuária. Guarda só o SHA-256: a chave aparece uma única vez, no app.
select public.ensure_owner_table('assistant_keys', $ddl$
create table public.assistant_keys (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() unique references auth.users (id) on delete cascade,
  key_hash        text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  include_private boolean not null default false,  -- mostrar tarefas de áreas privadas
  last_used_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz
)$ddl$);
revoke all on public.assistant_keys from anon;
grant select, insert, update, delete on public.assistant_keys to authenticated;

-- Tarefa mudada fora do app: o evento do Google é atualizado na próxima visita.
alter table public.tasks add column if not exists google_sync_pending boolean not null default false;
create index if not exists tasks_google_pending_idx on public.tasks (user_id) where google_sync_pending;

-- Confere a chave e devolve a linha dela. Uso interno das funções abaixo.
-- O update também trava a linha até o fim do pedido: dois pedidos da mesma chave
-- rodam um de cada vez, e a checagem de repetidos em assistant_add_tasks vale.
create or replace function public.assistant_auth(p_key text)
returns public.assistant_keys
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.assistant_keys;
begin
  update public.assistant_keys
     set last_used_at = now()
   where key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex')
     and deleted_at is null
  returning * into k;
  if k.id is null then
    raise exception 'assistant_invalid_key' using errcode = '28000';
  end if;
  return k;
end;
$$;

-- Formato devolvido ao assistente (sem ids internos além do da tarefa).
create or replace function public.assistant_task_json(t public.tasks)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', t.id,
    'titulo', t.title,
    'detalhes', t.description,
    'status', t.status,
    'prioridade', t.priority,
    'data', t.due_date,
    'hora', to_char(t.starts_at at time zone 'America/Fortaleza', 'HH24:MI'),
    'hora_fim', to_char(t.ends_at at time zone 'America/Fortaleza', 'HH24:MI'),
    'area', (select a.name from public.areas a where a.id = t.area_id and a.user_id = t.user_id),
    'top3_em', t.top3_on
  );
$$;

create or replace function public.assistant_list_tasks(p_key text, p_view text default 'abertos', p_search text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.assistant_keys := public.assistant_auth(p_key);
  today date := (now() at time zone 'America/Fortaleza')::date;
  items jsonb;
  total integer;
  hidden integer;
begin
  with matching as (
    select t.id, t.priority, t.due_date, t.starts_at, t.completed_at, t.created_at,
           (not k.include_private and coalesce(a.is_private, false)) as is_hidden
      from public.tasks t
      left join public.areas a on a.id = t.area_id
     where t.user_id = k.user_id
       and t.deleted_at is null
       and case p_view
             when 'feitos' then t.status = 'concluida' and t.completed_at >= now() - interval '14 days'
             when 'hoje' then t.status not in ('concluida', 'arquivada') and t.due_date <= today
             when 'proximos' then t.status not in ('concluida', 'arquivada') and t.due_date > today
             when 'sem_data' then t.status not in ('concluida', 'arquivada') and t.due_date is null
             else t.status not in ('concluida', 'arquivada')
           end
       and (coalesce(p_search, '') = ''
            or strpos(lower(t.title || ' ' || coalesce(t.description, '')), lower(p_search)) > 0)
  ), page as (
    select * from matching where not is_hidden
     order by case when p_view = 'feitos' then completed_at end desc nulls last,
              due_date nulls last, starts_at nulls last, priority, created_at desc
     limit 100
  )
  select (select count(*) from matching where not is_hidden),
         (select count(*) from matching where is_hidden),
         (select coalesce(jsonb_agg(public.assistant_task_json(t)
                   order by case when p_view = 'feitos' then p.completed_at end desc nulls last,
                            p.due_date nulls last, p.starts_at nulls last, p.priority, p.created_at desc), '[]'::jsonb)
            from page p join public.tasks t on t.id = p.id)
    into total, hidden, items;
  return jsonb_build_object('hoje', today, 'total', total, 'ocultos_de_areas_privadas', hidden, 'afazeres', items);
end;
$$;

-- p_tasks: [{titulo, detalhes, area (modelo), prioridade, data, hora, hora_fim}]
create or replace function public.assistant_add_tasks(p_key text, p_tasks jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.assistant_keys := public.assistant_auth(p_key);
  r jsonb;
  t public.tasks;
  v_due date;
  v_start timestamptz;
  v_end timestamptz;
  v_area uuid;
  created jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_tasks) is distinct from 'array' or jsonb_array_length(p_tasks) not between 1 and 20 then
    raise exception 'assistant_invalid_input';
  end if;
  for r in select * from jsonb_array_elements(p_tasks) loop
    v_due := (r ->> 'data')::date;
    v_start := (v_due + (r ->> 'hora')::time) at time zone 'America/Fortaleza';
    v_end := (v_due + (r ->> 'hora_fim')::time) at time zone 'America/Fortaleza';
    if v_end <= v_start then
      raise exception 'assistant_end_before_start';
    end if;
    if v_start is null then v_end := null; end if;
    v_area := null;
    if r ->> 'area' is not null then
      select a.id into v_area from public.areas a
       where a.user_id = k.user_id and a.template = r ->> 'area'
         and a.deleted_at is null and a.archived_at is null
       order by a.position limit 1;
    end if;

    -- O assistente pode repetir um pedido que demorou: não duplica em 2 minutos.
    select * into t from public.tasks x
     where x.user_id = k.user_id and x.deleted_at is null and x.title = r ->> 'titulo'
       and x.due_date is not distinct from v_due and x.starts_at is not distinct from v_start
       and x.created_at > now() - interval '2 minutes'
     limit 1;
    if not found then
      insert into public.tasks (user_id, title, description, priority, due_date, starts_at, ends_at, area_id, google_sync_pending)
      values (k.user_id, r ->> 'titulo', r ->> 'detalhes', coalesce((r ->> 'prioridade')::smallint, 2),
              v_due, v_start, v_end, v_area, v_start is not null)
      returning * into t;
    end if;
    created := created || public.assistant_task_json(t);
  end loop;
  return jsonb_build_object('afazeres', created);
end;
$$;

-- p_patch só traz o que muda. "data": null tira a data (e o horário); "hora": null tira o horário.
create or replace function public.assistant_update_task(p_key text, p_id uuid, p_patch jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.assistant_keys := public.assistant_auth(p_key);
  t public.tasks;
  v_due date;
  v_from time;
  v_to time;
  v_start timestamptz;
  v_end timestamptz;
  v_area uuid;
  v_status text;
begin
  select x.* into t
    from public.tasks x left join public.areas a on a.id = x.area_id
   where x.id = p_id and x.user_id = k.user_id and x.deleted_at is null
     and (k.include_private or not coalesce(a.is_private, false))
     for update of x;
  if not found then
    raise exception 'assistant_task_not_found' using errcode = 'P0002';
  end if;

  v_due := case when p_patch ? 'data' then (p_patch ->> 'data')::date else t.due_date end;
  v_from := case when p_patch ? 'hora' then (p_patch ->> 'hora')::time
                 else (t.starts_at at time zone 'America/Fortaleza')::time end;
  v_to := case when p_patch ? 'hora_fim' then (p_patch ->> 'hora_fim')::time
               -- Mudou só o começo: mantém a duração.
               when p_patch ? 'hora' then v_from + (t.ends_at - t.starts_at)
               else (t.ends_at at time zone 'America/Fortaleza')::time end;
  if v_from is not null and v_due is null and not (p_patch ? 'data') then
    raise exception 'assistant_time_without_date';
  end if;
  v_start := (v_due + v_from) at time zone 'America/Fortaleza';
  v_end := (v_due + v_to) at time zone 'America/Fortaleza';
  if v_end <= v_start and p_patch ->> 'hora_fim' is not null then
    raise exception 'assistant_end_before_start';
  end if;
  if v_start is null or v_end <= v_start then v_end := null; end if;

  v_area := t.area_id;
  if p_patch ->> 'area' is not null then
    select a.id into v_area from public.areas a
     where a.user_id = k.user_id and a.template = p_patch ->> 'area'
       and a.deleted_at is null and a.archived_at is null
     order by a.position limit 1;
    if v_area is null then
      raise exception 'assistant_area_not_found';
    end if;
  end if;
  v_status := coalesce(p_patch ->> 'status', t.status);

  update public.tasks x
     set title = coalesce(p_patch ->> 'titulo', x.title),
         description = case when p_patch ? 'detalhes' then p_patch ->> 'detalhes' else x.description end,
         priority = coalesce((p_patch ->> 'prioridade')::smallint, x.priority),
         due_date = v_due,
         starts_at = v_start,
         ends_at = v_end,
         area_id = v_area,
         status = v_status,
         completed_at = case when v_status <> 'concluida' then null else coalesce(x.completed_at, now()) end,
         google_sync_pending = x.google_sync_pending or x.calendar_event_id is not null or v_start is not null
   where x.id = t.id
  returning * into t;
  return public.assistant_task_json(t);
end;
$$;

-- Funções nascem abertas a todos: fecha tudo e libera só as três que pedem a chave.
revoke execute on function public.assistant_auth(text) from public, anon, authenticated;
revoke execute on function public.assistant_task_json(public.tasks) from public, anon, authenticated;
revoke execute on function public.assistant_list_tasks(text, text, text) from public, authenticated;
revoke execute on function public.assistant_add_tasks(text, jsonb) from public, authenticated;
revoke execute on function public.assistant_update_task(text, uuid, jsonb) from public, authenticated;
grant usage on schema public to anon;
grant execute on function public.assistant_list_tasks(text, text, text) to anon;
grant execute on function public.assistant_add_tasks(text, jsonb) to anon;
grant execute on function public.assistant_update_task(text, uuid, jsonb) to anon;

-- A API do Supabase precisa reler as funções novas.
notify pgrst, 'reload schema';

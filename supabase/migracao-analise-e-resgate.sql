-- Selo Digital: analise do negocio e codigo de resgate de uso unico.
-- Aplicar uma vez no SQL Editor do Supabase, projeto gzjigcxrrulftnkudooo.
-- Idempotente e sem apagar dados. Sem Wallet, sem lembretes, sem campanhas.

-- 1. Analise: o negocio le apenas os eventos dos seus proprios cartoes.
-- Funcao security definer para a policy nao entrar em recursao com cards.
create or replace function public.card_business_id(cid uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.business_id from public.cards c where c.id = cid;
$$;

revoke all on function public.card_business_id(uuid) from public;
grant execute on function public.card_business_id(uuid) to authenticated;

drop policy if exists stamp_events_negocio_select on public.stamp_events;
create policy stamp_events_negocio_select on public.stamp_events
  for select to authenticated
  using (public.is_business_owner(public.card_business_id(card_id)));

-- 2. Codigos de resgate: tabela sem leitura direta para ninguem.
-- O codigo em claro nunca fica guardado, so a impressao SHA-256 ligada
-- ao negocio. Todo o acesso passa pelas funcoes abaixo.
create table if not exists public.redemption_codes (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  invalidated_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists redemption_codes_business_hash_idx
  on public.redemption_codes (business_id, code_hash, created_at desc);

create index if not exists redemption_codes_card_idx
  on public.redemption_codes (card_id, created_at desc);

alter table public.redemption_codes enable row level security;
-- Sem policies de proposito: anon e authenticated nao leem nem escrevem
-- diretamente. So as funcoes security definer tratam dos codigos.

create or replace function public.hash_codigo_resgate(p_business_id uuid, p_codigo text)
returns text
language sql
immutable
set search_path = public
as $$
  select encode(sha256(convert_to(p_business_id::text || ':' || p_codigo, 'UTF8')), 'hex');
$$;

revoke all on function public.hash_codigo_resgate(uuid, text) from public;

-- Cliente com oferta pronta gera codigo de 8 digitos, valido 10 minutos.
-- Gerar um novo invalida o anterior ainda por usar do mesmo cartao.
create or replace function public.gerar_codigo_resgate(p_card_id uuid)
returns table (codigo text, expira_em timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card public.cards%rowtype;
  v_codigo text;
  v_hash text;
  v_expira timestamptz := now() + interval '10 minutes';
  v_tentativas int := 0;
begin
  if auth.uid() is null then
    raise exception 'sem sessao';
  end if;

  select c.* into v_card
  from public.cards c
  join public.customers cu on cu.id = c.customer_id
  where c.id = p_card_id and cu.user_id = auth.uid()
  for update of c;

  if not found then
    raise exception 'cartao nao encontrado';
  end if;
  if v_card.rewards_ready < 1 then
    raise exception 'sem oferta pronta';
  end if;

  update public.redemption_codes
  set invalidated_at = now()
  where card_id = p_card_id and used_at is null and invalidated_at is null;

  loop
    v_tentativas := v_tentativas + 1;
    v_codigo := lpad(floor(random() * 100000000)::bigint::text, 8, '0');
    v_hash := public.hash_codigo_resgate(v_card.business_id, v_codigo);
    exit when not exists (
      select 1 from public.redemption_codes r
      where r.business_id = v_card.business_id
        and r.code_hash = v_hash
        and r.used_at is null
        and r.invalidated_at is null
        and r.expires_at > now()
    );
    if v_tentativas >= 20 then
      raise exception 'nao foi possivel gerar codigo';
    end if;
  end loop;

  insert into public.redemption_codes
    (card_id, business_id, customer_id, code_hash, expires_at)
  values
    (v_card.id, v_card.business_id, v_card.customer_id, v_hash, v_expira);

  return query select v_codigo, v_expira;
end;
$$;

revoke all on function public.gerar_codigo_resgate(uuid) from public;
grant execute on function public.gerar_codigo_resgate(uuid) to authenticated;

-- Negocio consulta o codigo antes de entregar: nao desconta nada.
-- Codigo de outro negocio nao e encontrado, porque a impressao inclui
-- o negocio. Estados: valido, usado, expirado, sem_oferta, nao_encontrado.
create or replace function public.consultar_codigo_resgate(p_business_id uuid, p_codigo text)
returns table (estado text, cliente text, oferta text, expira_em timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_codigo text := regexp_replace(coalesce(p_codigo, ''), '\D', '', 'g');
  v_row public.redemption_codes%rowtype;
  v_rewards int;
  v_cliente text;
  v_oferta text;
begin
  if auth.uid() is null or not public.is_business_owner(p_business_id) then
    return query select 'nao_encontrado'::text, null::text, null::text, null::timestamptz;
    return;
  end if;
  if length(v_codigo) <> 8 then
    return query select 'nao_encontrado'::text, null::text, null::text, null::timestamptz;
    return;
  end if;

  select r.* into v_row
  from public.redemption_codes r
  where r.business_id = p_business_id
    and r.code_hash = public.hash_codigo_resgate(p_business_id, v_codigo)
  order by r.created_at desc
  limit 1;

  if not found then
    return query select 'nao_encontrado'::text, null::text, null::text, null::timestamptz;
    return;
  end if;

  select cu.display_name, b.reward, c.rewards_ready
    into v_cliente, v_oferta, v_rewards
  from public.cards c
  join public.customers cu on cu.id = c.customer_id
  join public.businesses b on b.id = c.business_id
  where c.id = v_row.card_id;

  if v_row.used_at is not null then
    return query select 'usado'::text, v_cliente, v_oferta, v_row.expires_at;
  elsif v_row.invalidated_at is not null or v_row.expires_at <= now() then
    return query select 'expirado'::text, v_cliente, v_oferta, v_row.expires_at;
  elsif coalesce(v_rewards, 0) < 1 then
    return query select 'sem_oferta'::text, v_cliente, v_oferta, v_row.expires_at;
  else
    return query select 'valido'::text, v_cliente, v_oferta, v_row.expires_at;
  end if;
end;
$$;

revoke all on function public.consultar_codigo_resgate(uuid, text) from public;
grant execute on function public.consultar_codigo_resgate(uuid, text) to authenticated;

-- Confirmacao atomica: tranca codigo e cartao, confirma dono, validade
-- e uso unico, desconta a oferta uma so vez e regista o evento.
create or replace function public.confirmar_codigo_resgate(p_business_id uuid, p_codigo text)
returns table (estado text, cliente text, oferta text, ofertas_restantes int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_codigo text := regexp_replace(coalesce(p_codigo, ''), '\D', '', 'g');
  v_row public.redemption_codes%rowtype;
  v_card public.cards%rowtype;
  v_cliente text;
  v_oferta text;
begin
  if auth.uid() is null or not public.is_business_owner(p_business_id) then
    return query select 'nao_encontrado'::text, null::text, null::text, null::int;
    return;
  end if;
  if length(v_codigo) <> 8 then
    return query select 'nao_encontrado'::text, null::text, null::text, null::int;
    return;
  end if;

  select r.* into v_row
  from public.redemption_codes r
  where r.business_id = p_business_id
    and r.code_hash = public.hash_codigo_resgate(p_business_id, v_codigo)
  order by r.created_at desc
  limit 1
  for update;

  if not found then
    return query select 'nao_encontrado'::text, null::text, null::text, null::int;
    return;
  end if;

  select c.* into v_card from public.cards c where c.id = v_row.card_id for update;

  select cu.display_name, b.reward into v_cliente, v_oferta
  from public.customers cu
  join public.businesses b on b.id = v_row.business_id
  where cu.id = v_row.customer_id;

  if v_row.used_at is not null then
    return query select 'usado'::text, v_cliente, v_oferta, v_card.rewards_ready;
    return;
  end if;
  if v_row.invalidated_at is not null or v_row.expires_at <= now() then
    return query select 'expirado'::text, v_cliente, v_oferta, v_card.rewards_ready;
    return;
  end if;
  if v_card.rewards_ready < 1 then
    return query select 'sem_oferta'::text, v_cliente, v_oferta, v_card.rewards_ready;
    return;
  end if;

  update public.cards
  set rewards_ready = rewards_ready - 1, updated_at = now()
  where id = v_card.id
  returning * into v_card;

  update public.redemption_codes set used_at = now() where id = v_row.id;

  insert into public.stamp_events (card_id, kind) values (v_card.id, 'redeem');

  return query select 'confirmado'::text, v_cliente, v_oferta, v_card.rewards_ready;
end;
$$;

revoke all on function public.confirmar_codigo_resgate(uuid, text) from public;
grant execute on function public.confirmar_codigo_resgate(uuid, text) to authenticated;

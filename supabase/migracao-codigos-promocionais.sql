-- Selo Digital: codigos promocionais por negocio e apagar cartao pelo cliente.
-- Aplicar uma vez no SQL Editor do Supabase, projeto gzjigcxrrulftnkudooo.
-- Nao apaga dados existentes. O codigo principal businesses.promo_code
-- continua sempre ativo e nao e tocado por esta migracao.

create table if not exists public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  code text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint promo_codes_code_formato check (
    code ~ '^[A-Z0-9-]{6,24}$'
    and left(code, 1) <> '-'
    and right(code, 1) <> '-'
  )
);

create unique index if not exists promo_codes_code_unico
  on public.promo_codes (upper(code));

create index if not exists promo_codes_business_idx
  on public.promo_codes (business_id, created_at);

alter table public.promo_codes enable row level security;

-- Um codigo promocional nunca pode colidir com o codigo principal
-- de nenhum negocio, e o principal nunca pode colidir com um promocional.
create or replace function public.verificar_colisao_codigo_promo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.businesses b
    where upper(coalesce(b.promo_code, '')) = upper(new.code)
  ) then
    raise exception 'codigo ja em uso' using errcode = '23505';
  end if;
  return new;
end;
$$;

drop trigger if exists promo_codes_sem_colisao on public.promo_codes;
create trigger promo_codes_sem_colisao
  before insert or update of code on public.promo_codes
  for each row execute function public.verificar_colisao_codigo_promo();

create or replace function public.verificar_colisao_codigo_principal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.promo_code is not null and exists (
    select 1 from public.promo_codes p
    where upper(p.code) = upper(new.promo_code)
  ) then
    raise exception 'codigo ja em uso' using errcode = '23505';
  end if;
  return new;
end;
$$;

drop trigger if exists businesses_sem_colisao_promo on public.businesses;
create trigger businesses_sem_colisao_promo
  before insert or update of promo_code on public.businesses
  for each row execute function public.verificar_colisao_codigo_principal();

-- O dono gere apenas os codigos do seu negocio. Sem leitura publica:
-- estranhos nao veem a lista de codigos de ninguem.
drop policy if exists promo_codes_dono_select on public.promo_codes;
create policy promo_codes_dono_select on public.promo_codes
  for select to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ));

drop policy if exists promo_codes_dono_insert on public.promo_codes;
create policy promo_codes_dono_insert on public.promo_codes
  for insert to authenticated
  with check (exists (
    select 1 from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ));

drop policy if exists promo_codes_dono_update on public.promo_codes;
create policy promo_codes_dono_update on public.promo_codes
  for update to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ));

drop policy if exists promo_codes_dono_delete on public.promo_codes;
create policy promo_codes_dono_delete on public.promo_codes
  for delete to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = business_id and b.owner_id = auth.uid()
  ));

-- Validacao de adesao sem expor a lista: devolve so o negocio do codigo
-- quando o codigo esta ativo, principal ou promocional.
create or replace function public.validar_codigo_adesao(codigo text)
returns table (business_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select b.id from public.businesses b
    where upper(coalesce(b.promo_code, '')) = upper(trim(codigo))
  union
  select p.business_id from public.promo_codes p
    where upper(p.code) = upper(trim(codigo)) and p.active
  limit 1;
$$;

revoke all on function public.validar_codigo_adesao(text) from public;
grant execute on function public.validar_codigo_adesao(text) to anon, authenticated;

-- Saber se um codigo ja existe em qualquer lado, sem revelar de quem e.
-- ignorar_business serve para o dono editar o seu codigo principal.
create or replace function public.codigo_em_uso(codigo text, ignorar_business uuid default null)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.businesses b
    where upper(coalesce(b.promo_code, '')) = upper(trim(codigo))
      and (ignorar_business is null or b.id <> ignorar_business)
  ) or exists (
    select 1 from public.promo_codes p
    where upper(p.code) = upper(trim(codigo))
      and (ignorar_business is null or p.business_id <> ignorar_business)
  );
$$;

revoke all on function public.codigo_em_uso(text, uuid) from public;
grant execute on function public.codigo_em_uso(text, uuid) to anon, authenticated;

-- Apagar cartao: so o cliente dono do cartao. Primeiro os eventos dele,
-- depois o cartao. Nunca apaga conta, negocio nem cartoes de outros.
create or replace function public.is_card_customer(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.cards c
    join public.customers cu on cu.id = c.customer_id
    where c.id = cid and cu.user_id = auth.uid()
  );
$$;

revoke all on function public.is_card_customer(uuid) from public;
grant execute on function public.is_card_customer(uuid) to authenticated;

drop policy if exists cards_cliente_delete on public.cards;
create policy cards_cliente_delete on public.cards
  for delete to authenticated
  using (public.is_card_customer(id));

drop policy if exists stamp_events_cliente_delete on public.stamp_events;
create policy stamp_events_cliente_delete on public.stamp_events
  for delete to authenticated
  using (public.is_card_customer(card_id));

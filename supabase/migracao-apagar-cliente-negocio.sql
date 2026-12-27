-- Selo Digital: o negocio apaga o cartao de um cliente no seu negocio.
-- Aplicar uma vez no SQL Editor do Supabase, projeto gzjigcxrrulftnkudooo.
-- Idempotente e sem apagar dados por si so. So cria policies de delete.
--
-- Apagar o cartao remove tambem os codigos de resgate desse cartao,
-- porque redemption_codes.card_id tem on delete cascade, confirmado na
-- migracao de analise e resgate. A app apaga primeiro os eventos e
-- depois o cartao, e confirma a remocao antes de mostrar sucesso.
-- A conta do cliente e o perfil dele nao sao tocados.

-- Funcoes security definer ja existentes, repostas aqui para a migracao
-- ser completa e nao entrar em recursao com as policies de cards.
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

-- So o dono do negocio apaga cartoes do seu negocio.
drop policy if exists cards_negocio_delete on public.cards;
create policy cards_negocio_delete on public.cards
  for delete to authenticated
  using (public.is_business_owner(business_id));

-- So o dono do negocio apaga eventos dos cartoes do seu negocio.
drop policy if exists stamp_events_negocio_delete on public.stamp_events;
create policy stamp_events_negocio_delete on public.stamp_events
  for delete to authenticated
  using (public.is_business_owner(public.card_business_id(card_id)));

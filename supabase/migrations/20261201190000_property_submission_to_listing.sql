-- Conecta a curadoria da propriedade ao anúncio final sem exigir um segundo
-- cadastro do proprietário. A conversão é atômica, idempotente e exclusiva
-- da administração.
begin;

alter table public.property_interest_submissions
  add column if not exists property_id uuid unique references public.properties(id) on delete set null;

drop policy if exists "proprietário acompanha próprias solicitações" on public.property_interest_submissions;
create policy "proprietário acompanha próprias solicitações"
  on public.property_interest_submissions
  for select to authenticated
  using (owner_id = auth.uid());

create or replace function public.approve_property_submission(p_submission_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_submission public.property_interest_submissions%rowtype;
  v_org public.organizations%rowtype;
  v_property_id uuid;
  v_category_id uuid;
  v_category_slug text;
begin
  if not public.is_admin() then
    raise exception 'ADMIN_REQUIRED' using errcode = '42501';
  end if;

  select * into v_submission
  from public.property_interest_submissions
  where id = p_submission_id
  for update;

  if not found then
    raise exception 'SUBMISSION_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_submission.property_id is not null then
    return v_submission.property_id;
  end if;

  select o.* into v_org
  from public.organizations o
  join public.organization_members m on m.organization_id = o.id
  where m.profile_id = v_submission.owner_id and o.kind = 'host'
  order by (o.status = 'active') desc, (m.member_role = 'owner') desc, o.created_at
  limit 1;

  if not found then
    raise exception 'HOST_ORGANIZATION_REQUIRED' using errcode = '22023';
  end if;
  if v_org.status <> 'active' then
    raise exception 'ORGANIZATION_NOT_ACTIVE' using errcode = '22023';
  end if;

  v_category_slug := case v_submission.property_type
    when 'Apartamento' then 'apartamento'
    when 'Pousada' then 'pousada'
    when 'Flat' then 'flat-pe-na-areia'
    when 'Loft' then 'loft'
    else 'casa'
  end;
  select id into v_category_id from public.categories
  where kind = 'stay' and slug = v_category_slug limit 1;

  insert into public.properties (
    org_id, owner_id, category_id, name, slug, summary, description,
    neighborhood, city, state, capacity, bedrooms, bathrooms,
    base_price_cents, cleaning_fee_cents, min_nights, show_public_prices,
    status, cover_url
  ) values (
    v_org.id, v_submission.owner_id, v_category_id, v_submission.property_name,
    'imovel-' || replace(gen_random_uuid()::text, '-', ''),
    left(v_submission.description, 180), v_submission.description,
    v_submission.neighborhood, 'Arraial do Cabo', 'RJ',
    v_submission.capacity, v_submission.bedrooms, v_submission.bathrooms,
    0, 0, 1, false, 'draft', v_submission.photo_urls[1]
  ) returning id into v_property_id;

  insert into public.property_photos (property_id, url, alt, sort, type)
  select v_property_id, photo.url, v_submission.property_name, photo.ordinality - 1, 'image'
  from unnest(v_submission.photo_urls) with ordinality as photo(url, ordinality);

  insert into public.property_amenities (property_id, amenity_id)
  select distinct v_property_id, a.id
  from public.amenities a
  join unnest(v_submission.amenities) submitted(label) on lower(a.label) = lower(submitted.label)
  on conflict do nothing;

  update public.property_interest_submissions
  set status = 'approved', property_id = v_property_id, updated_at = now()
  where id = v_submission.id;
  return v_property_id;
end;
$$;

revoke all on function public.approve_property_submission(uuid) from public, anon;
grant execute on function public.approve_property_submission(uuid) to authenticated;

create or replace function public.guard_property_publication()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    if not exists (select 1 from public.organizations o where o.id = new.org_id and o.status = 'active') then
      raise exception 'ORGANIZATION_NOT_ACTIVE' using errcode = '23514';
    end if;
    if new.base_price_cents <= 0 then
      raise exception 'PRICE_REQUIRED' using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.property_photos p
      where p.property_id = new.id and coalesce(p.type, 'image') = 'image'
    ) then
      raise exception 'PHOTO_REQUIRED' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_property_publication on public.properties;
create trigger guard_property_publication
  before insert or update of status on public.properties
  for each row execute function public.guard_property_publication();

commit;

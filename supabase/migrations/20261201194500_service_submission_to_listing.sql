-- Fluxo de curadoria de passeios e experiências. O prestador envia uma única
-- ficha; a administração aprova o perfil comercial e converte o material em
-- anúncio rascunho, sem reenvio de dados ou mídias.
begin;

create table if not exists public.service_interest_submissions (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  contact_name text not null,
  contact_phone text not null,
  contact_email text not null,
  business_name text not null,
  service_name text not null,
  service_type text not null,
  location text not null,
  meeting_point text,
  duration_minutes integer not null check (duration_minutes >= 15),
  capacity integer not null check (capacity > 0),
  price_cents integer not null check (price_cents > 0),
  price_mode text not null default 'per_person' check (price_mode in ('per_person','per_group')),
  description text not null,
  included text[] not null default '{}',
  photo_urls text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','contacted','approved','rejected')),
  admin_note text,
  service_id uuid unique references public.services(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.service_interest_submissions enable row level security;
revoke all on public.service_interest_submissions from anon, authenticated;
grant select on public.service_interest_submissions to authenticated;
grant update (status, admin_note) on public.service_interest_submissions to authenticated;

drop policy if exists "curadoria lê solicitações de serviços" on public.service_interest_submissions;
create policy "curadoria lê solicitações de serviços"
  on public.service_interest_submissions for select to authenticated
  using (public.is_admin());
drop policy if exists "curadoria atualiza solicitações de serviços" on public.service_interest_submissions;
create policy "curadoria atualiza solicitações de serviços"
  on public.service_interest_submissions for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "prestador acompanha próprias solicitações" on public.service_interest_submissions;
create policy "prestador acompanha próprias solicitações"
  on public.service_interest_submissions for select to authenticated
  using (provider_id = auth.uid());

create or replace function public.submit_service_interest(p_submission jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_provider uuid := auth.uid();
  v_org_id uuid;
  v_business_name text := btrim(coalesce(p_submission->>'business_name',''));
begin
  if v_provider is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
  if not exists (select 1 from public.profiles p where p.id=v_provider and p.role='provider') then
    raise exception 'PROVIDER_REQUIRED' using errcode='42501';
  end if;
  if length(coalesce(p_submission->>'contact_name','')) < 2
    or length(coalesce(p_submission->>'contact_phone','')) < 8
    or length(coalesce(p_submission->>'contact_email','')) < 5
    or length(v_business_name) < 2
    or length(coalesce(p_submission->>'service_name','')) < 2
    or length(coalesce(p_submission->>'location','')) < 2
    or length(coalesce(p_submission->>'description','')) < 10 then
    raise exception 'INVALID_SUBMISSION' using errcode='22023';
  end if;
  if (p_submission->>'duration_minutes')::integer < 15
    or (p_submission->>'capacity')::integer < 1
    or (p_submission->>'price_cents')::integer < 1
    or coalesce(p_submission->>'price_mode','') not in ('per_person','per_group') then
    raise exception 'INVALID_OPERATION_DETAILS' using errcode='22023';
  end if;
  if jsonb_typeof(p_submission->'photo_urls') <> 'array'
    or jsonb_array_length(p_submission->'photo_urls') < 3
    or jsonb_array_length(p_submission->'photo_urls') > 20
    or exists (
      select 1 from jsonb_array_elements_text(p_submission->'photo_urls') u(url)
      where split_part(u.url, '/storage/v1/object/public/media/', 2)
        not like v_provider::text || '/service-submissions/%'
    ) then
    raise exception 'INVALID_PHOTOS' using errcode='22023';
  end if;

  select o.id into v_org_id
  from public.organizations o
  join public.organization_members m on m.organization_id=o.id
  where m.profile_id=v_provider and o.kind='operator'
  order by (m.member_role='owner') desc, o.created_at
  limit 1;

  if v_org_id is null then
    insert into public.organizations (name, slug, kind, status, bio, phone, email, created_by)
    values (
      v_business_name,
      'operador-' || replace(gen_random_uuid()::text, '-', ''),
      'operator', 'pending', left(p_submission->>'description', 500),
      p_submission->>'contact_phone', p_submission->>'contact_email', v_provider
    ) returning id into v_org_id;
    insert into public.organization_members (organization_id, profile_id, member_role)
    values (v_org_id, v_provider, 'owner');
  end if;

  insert into public.service_interest_submissions (
    provider_id, organization_id, contact_name, contact_phone, contact_email,
    business_name, service_name, service_type, location, meeting_point,
    duration_minutes, capacity, price_cents, price_mode, description, included, photo_urls
  ) values (
    v_provider, v_org_id, p_submission->>'contact_name', p_submission->>'contact_phone',
    p_submission->>'contact_email', v_business_name, p_submission->>'service_name',
    p_submission->>'service_type', p_submission->>'location', nullif(p_submission->>'meeting_point',''),
    (p_submission->>'duration_minutes')::integer, (p_submission->>'capacity')::integer,
    (p_submission->>'price_cents')::integer, p_submission->>'price_mode', p_submission->>'description',
    coalesce(array(select jsonb_array_elements_text(p_submission->'included')), '{}'),
    coalesce(array(select jsonb_array_elements_text(p_submission->'photo_urls')), '{}')
  ) returning id into v_id;
  return v_id;
end; $$;
revoke all on function public.submit_service_interest(jsonb) from public, anon;
grant execute on function public.submit_service_interest(jsonb) to authenticated;

drop policy if exists "provider uploads submission photos" on storage.objects;
create policy "provider uploads submission photos" on storage.objects
  for insert to authenticated with check (
    bucket_id='media'
    and (storage.foldername(name))[1]=auth.uid()::text
    and (storage.foldername(name))[2]='service-submissions'
    and exists (select 1 from public.profiles p where p.id=auth.uid() and p.role='provider')
  );

create or replace function public.approve_service_submission(p_submission_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_submission public.service_interest_submissions%rowtype;
  v_service_id uuid;
  v_category_id uuid;
  v_category_slug text;
  v_kind text;
begin
  if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  select * into v_submission from public.service_interest_submissions
    where id=p_submission_id for update;
  if not found then raise exception 'SUBMISSION_NOT_FOUND' using errcode='P0002'; end if;
  if v_submission.service_id is not null then return v_submission.service_id; end if;

  update public.organizations set status='active'
  where id=v_submission.organization_id and kind='operator';
  if not found then raise exception 'OPERATOR_ORGANIZATION_REQUIRED' using errcode='22023'; end if;

  v_category_slug := case v_submission.service_type
    when 'Passeio de barco' then 'passeio-de-barco'
    when 'Mergulho' then 'mergulho'
    when 'City tour / guia' then 'city-tour'
    when 'Bate e volta' then 'bate-e-volta'
    else 'experiencia-nautica'
  end;
  v_kind := case
    when v_submission.service_type='Passeio de barco' then 'boat_tour'
    when v_submission.service_type='City tour / guia' then 'guide'
    else 'experience'
  end;
  select id into v_category_id from public.categories
    where kind='tour' and slug=v_category_slug limit 1;

  insert into public.services (
    org_id, category_id, kind, name, slug, summary, description,
    duration_minutes, meeting_point, included, price_per_person_cents,
    price_mode, price_group_size, min_guests, max_guests, status, cover_url
  ) values (
    v_submission.organization_id, v_category_id, v_kind, v_submission.service_name,
    'servico-' || replace(gen_random_uuid()::text, '-', ''),
    left(v_submission.description, 180), v_submission.description,
    v_submission.duration_minutes,
    concat_ws(' · ', nullif(v_submission.location,''), nullif(v_submission.meeting_point,'')),
    to_jsonb(v_submission.included), v_submission.price_cents,
    v_submission.price_mode,
    case when v_submission.price_mode='per_group' then v_submission.capacity else null end,
    1, v_submission.capacity, 'draft', v_submission.photo_urls[1]
  ) returning id into v_service_id;

  insert into public.service_media (service_id, url, type, sort)
  select v_service_id, photo.url, 'image', photo.ordinality - 1
  from unnest(v_submission.photo_urls) with ordinality as photo(url, ordinality);

  update public.service_interest_submissions
  set status='approved', service_id=v_service_id, updated_at=now()
  where id=v_submission.id;
  return v_service_id;
end; $$;
revoke all on function public.approve_service_submission(uuid) from public, anon;
grant execute on function public.approve_service_submission(uuid) to authenticated;

create or replace function public.guard_service_publication()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status='published' and (tg_op='INSERT' or old.status is distinct from new.status) then
    if not exists (select 1 from public.organizations o where o.id=new.org_id and o.status='active') then
      raise exception 'ORGANIZATION_NOT_ACTIVE' using errcode='23514';
    end if;
    if new.price_per_person_cents <= 0 then
      raise exception 'PRICE_REQUIRED' using errcode='23514';
    end if;
    if not exists (select 1 from public.service_media m where m.service_id=new.id and m.type='image') then
      raise exception 'PHOTO_REQUIRED' using errcode='23514';
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists guard_service_publication on public.services;
create trigger guard_service_publication
  before insert or update of status on public.services
  for each row execute function public.guard_service_publication();

commit;

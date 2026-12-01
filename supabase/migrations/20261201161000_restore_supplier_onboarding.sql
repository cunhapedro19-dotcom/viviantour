-- Restaura somente o primeiro cadastro do fornecedor sem reabrir as escritas
-- administrativas bloqueadas pela contenção do MVP.
begin;

create or replace function public.create_supplier_organization(
  p_name text,
  p_slug text,
  p_kind public.org_kind,
  p_bio text default null,
  p_phone text default null
) returns table(id uuid, name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_role public.user_role;
  v_org_id uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text := lower(btrim(coalesce(p_slug, '')));
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  select p.role into v_role
    from public.profiles p
    where p.id = v_user_id;

  if v_role is null or
     (p_kind = 'host' and v_role <> 'owner') or
     (p_kind = 'operator' and v_role <> 'provider') then
    raise exception 'INVALID_SUPPLIER_ROLE' using errcode = '42501';
  end if;

  if v_name = '' or char_length(v_name) > 120 then
    raise exception 'INVALID_ORGANIZATION_NAME' using errcode = '22023';
  end if;
  if v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' or char_length(v_slug) > 160 then
    raise exception 'INVALID_ORGANIZATION_SLUG' using errcode = '22023';
  end if;
  if char_length(coalesce(p_bio, '')) > 500 or char_length(coalesce(p_phone, '')) > 40 then
    raise exception 'INVALID_ORGANIZATION_DETAILS' using errcode = '22023';
  end if;

  if exists (
    select 1
      from public.organization_members m
      join public.organizations o on o.id = m.organization_id
      where m.profile_id = v_user_id and o.kind = p_kind
  ) then
    raise exception 'SUPPLIER_ALREADY_ONBOARDED' using errcode = '23505';
  end if;

  insert into public.organizations (name, slug, kind, status, bio, phone, created_by)
    values (v_name, v_slug, p_kind, 'pending', nullif(btrim(p_bio), ''), nullif(btrim(p_phone), ''), v_user_id)
    returning organizations.id into v_org_id;

  insert into public.organization_members (organization_id, profile_id, member_role)
    values (v_org_id, v_user_id, 'owner');

  return query
    select o.id, o.name from public.organizations o where o.id = v_org_id;
end;
$$;

revoke all on function public.create_supplier_organization(text, text, public.org_kind, text, text)
  from public, anon;
grant execute on function public.create_supplier_organization(text, text, public.org_kind, text, text)
  to authenticated;

commit;

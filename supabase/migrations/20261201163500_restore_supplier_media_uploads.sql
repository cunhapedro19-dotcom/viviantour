-- Permite que fornecedores enviem e removam mídia apenas dentro da própria
-- pasta no bucket público. As permissões administrativas existentes permanecem.
begin;

drop policy if exists "supplier uploads own media" on storage.objects;
create policy "supplier uploads own media" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
    and (storage.foldername(name))[2] in ('rascunhos', 'imoveis', 'passeios')
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('owner', 'provider')
    )
  );

drop policy if exists "supplier removes own media" on storage.objects;
create policy "supplier removes own media" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
    and (storage.foldername(name))[2] in ('rascunhos', 'imoveis', 'passeios')
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('owner', 'provider')
    )
  );

commit;

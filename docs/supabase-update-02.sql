-- Run on the same external database as supabase-setup.sql.
-- Signed-in members may browse cards without premium. Existing table policies,
-- private contacts, payments, messages and individual profile access stay unchanged.
begin;
create or replace function public.browse_profile_previews(_county text default null)
returns table (id uuid, name text, age integer, location text, avatar_url text)
language sql stable security definer set search_path = public
as $$
  select p.id, p.name, p.age, p.location, p.avatar_url
  from public.profiles p
  where auth.uid() is not null
    and exists (select 1 from public.profiles me where me.id = auth.uid())
    and p.id <> auth.uid()
    and not public.has_role(p.id, 'admin')
    and (_county is null or p.location ilike _county)
  order by p.created_at desc, p.id desc
  limit 200
$$;
revoke all on function public.browse_profile_previews(text) from public, anon;
grant execute on function public.browse_profile_previews(text) to authenticated;
commit;
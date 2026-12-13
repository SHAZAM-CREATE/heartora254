-- heartora254: one-time setup for your Supabase project.
-- Run the whole script once in Supabase: SQL Editor -> New query -> paste -> Run.

-- ============ Roles ============
create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users read own roles" on public.user_roles
  for select to authenticated using (user_id = auth.uid());

-- ============ Settings (admin editable) ============
create table public.settings (
  id boolean primary key default true check (id),
  premium_fee numeric(12,2) not null default 200 check (premium_fee >= 0),
  min_withdrawal numeric(12,2) not null default 500 check (min_withdrawal >= 0),
  referral_percent numeric(5,2) not null default 50 check (referral_percent between 0 and 100),
  updated_at timestamptz not null default now()
);
grant select, update on public.settings to authenticated;
grant all on public.settings to service_role;
alter table public.settings enable row level security;
create policy "Signed-in users read settings" on public.settings
  for select to authenticated using (true);
create policy "Admins update settings" on public.settings
  for update to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
insert into public.settings (id) values (true);

-- ============ Profiles ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  age integer check (age is null or age between 18 and 120),
  location text not null default '',
  avatar_url text,
  whatsapp_unlock_price numeric(12,2) not null default 100 check (whatsapp_unlock_price >= 0),
  referral_code text not null unique,
  referred_by uuid references public.profiles(id) on delete set null,
  premium_paid boolean not null default false,
  created_at timestamptz not null default now()
);
create index profiles_referred_by_idx on public.profiles (referred_by);
grant select on public.profiles to authenticated;
grant update (name, age, location, avatar_url, whatsapp_unlock_price) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create or replace function public.is_premium(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = _user_id and premium_paid)
$$;
revoke execute on function public.is_premium(uuid) from public, anon;
grant execute on function public.is_premium(uuid) to authenticated, service_role;

-- Own profile always; admin sees everyone; paid members see everyone except the admin.
create policy "Read profiles" on public.profiles
  for select to authenticated using (
    id = auth.uid()
    or public.has_role(auth.uid(), 'admin')
    or (public.is_premium(auth.uid()) and not public.has_role(id, 'admin'))
  );
create policy "Update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Private contact details: only the owner reads them directly.
create table public.private_contacts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  contact_number text not null default '',
  whatsapp_number text not null default ''
);
grant select, insert, update on public.private_contacts to authenticated;
grant all on public.private_contacts to service_role;
alter table public.private_contacts enable row level security;
create policy "Owner reads contacts" on public.private_contacts
  for select to authenticated using (user_id = auth.uid());
create policy "Owner adds contacts" on public.private_contacts
  for insert to authenticated with check (user_id = auth.uid());
create policy "Owner updates contacts" on public.private_contacts
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============ Sign-up: create profile, role, referral ============
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _age integer;
  _referrer uuid;
begin
  begin
    _age := nullif(new.raw_user_meta_data ->> 'age', '')::integer;
  exception when others then
    _age := null;
  end;
  if _age is not null and (_age < 18 or _age > 120) then
    _age := null;
  end if;

  select id into _referrer from public.profiles
  where referral_code = upper(coalesce(new.raw_user_meta_data ->> 'ref', ''));

  insert into public.profiles (id, name, age, location, referral_code, referred_by)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    _age,
    coalesce(new.raw_user_meta_data ->> 'location', ''),
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
    _referrer
  );
  insert into public.private_contacts (user_id, contact_number, whatsapp_number)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'contact_number', ''),
    coalesce(new.raw_user_meta_data ->> 'whatsapp_number', '')
  );
  insert into public.user_roles (user_id, role) values (new.id, 'user');
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- The admin role goes to the admin email, only once that email is confirmed.
create or replace function public.grant_admin_on_confirm()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) = 'josephkinyua1235@gmail.com' and new.email_confirmed_at is not null then
    insert into public.user_roles (user_id, role) values (new.id, 'admin')
    on conflict (user_id, role) do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.grant_admin_on_confirm() from public, anon, authenticated;

create trigger on_auth_user_confirmed
  after insert or update of email_confirmed_at, email on auth.users
  for each row execute function public.grant_admin_on_confirm();

-- ============ Payments (written only by the server) ============
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  kind text not null check (kind in ('premium', 'whatsapp_unlock')),
  target_user_id uuid,
  amount numeric(12,2) not null check (amount > 0),
  phone text not null,
  status text not null default 'pending' check (status in ('pending', 'success', 'failed')),
  provider_reference text,
  checkout_request_id text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index payments_user_id_idx on public.payments (user_id);
create index payments_status_idx on public.payments (status);
create index payments_checkout_request_id_idx on public.payments (checkout_request_id);
grant select on public.payments to authenticated;
grant all on public.payments to service_role;
alter table public.payments enable row level security;
create policy "Read own payments or admin" on public.payments
  for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.whatsapp_unlocks (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (buyer_id, owner_id)
);
create index whatsapp_unlocks_owner_id_idx on public.whatsapp_unlocks (owner_id);
create index whatsapp_unlocks_payment_id_idx on public.whatsapp_unlocks (payment_id);
grant select on public.whatsapp_unlocks to authenticated;
grant all on public.whatsapp_unlocks to service_role;
alter table public.whatsapp_unlocks enable row level security;
create policy "Read own unlocks" on public.whatsapp_unlocks
  for select to authenticated using (buyer_id = auth.uid() or owner_id = auth.uid());

-- ============ Wallet ============
create table public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  phone text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index withdrawals_user_id_idx on public.withdrawals (user_id);
create index withdrawals_status_idx on public.withdrawals (status);
grant select on public.withdrawals to authenticated;
grant all on public.withdrawals to service_role;
alter table public.withdrawals enable row level security;
create policy "Read own withdrawals or admin" on public.withdrawals
  for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('whatsapp_unlock', 'referral', 'withdrawal', 'withdrawal_refund')),
  amount numeric(12,2) not null,
  payment_id uuid references public.payments(id) on delete set null,
  withdrawal_id uuid references public.withdrawals(id) on delete set null,
  created_at timestamptz not null default now()
);
create index wallet_transactions_user_id_idx on public.wallet_transactions (user_id);
create index wallet_transactions_payment_id_idx on public.wallet_transactions (payment_id);
create index wallet_transactions_withdrawal_id_idx on public.wallet_transactions (withdrawal_id);
grant select on public.wallet_transactions to authenticated;
grant all on public.wallet_transactions to service_role;
alter table public.wallet_transactions enable row level security;
create policy "Read own wallet or admin" on public.wallet_transactions
  for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

-- Called by the server when PayHero confirms a payment. Safe to call twice.
create or replace function public.complete_payment(_payment_id uuid, _provider_reference text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  p public.payments;
  _referrer uuid;
  _percent numeric;
begin
  select * into p from public.payments where id = _payment_id and status = 'pending' for update;
  if not found then
    return false;
  end if;

  update public.payments
  set status = 'success', completed_at = now(),
      provider_reference = coalesce(_provider_reference, provider_reference)
  where id = p.id;

  if p.kind = 'premium' then
    update public.profiles set premium_paid = true where id = p.user_id
    returning referred_by into _referrer;
    if _referrer is not null then
      select referral_percent into _percent from public.settings;
      if _percent > 0 then
        insert into public.wallet_transactions (user_id, type, amount, payment_id)
        values (_referrer, 'referral', round(p.amount * _percent / 100, 2), p.id);
      end if;
    end if;
  elsif p.kind = 'whatsapp_unlock' and p.target_user_id is not null
        and exists (select 1 from public.profiles where id = p.target_user_id)
        and exists (select 1 from public.profiles where id = p.user_id) then
    insert into public.whatsapp_unlocks (buyer_id, owner_id, payment_id)
    values (p.user_id, p.target_user_id, p.id)
    on conflict (buyer_id, owner_id) do nothing;
    insert into public.wallet_transactions (user_id, type, amount, payment_id)
    values (p.target_user_id, 'whatsapp_unlock', p.amount, p.id);
  end if;
  return true;
end $$;
revoke execute on function public.complete_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.complete_payment(uuid, text) to service_role;

create or replace function public.wallet_balance()
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0) from public.wallet_transactions where user_id = auth.uid()
$$;
revoke execute on function public.wallet_balance() from public, anon;
grant execute on function public.wallet_balance() to authenticated;

create or replace function public.request_withdrawal(_amount numeric, _phone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _min numeric;
  _balance numeric;
  _id uuid;
begin
  if _uid is null then raise exception 'Not signed in'; end if;
  if _amount is null or _amount <= 0 then raise exception 'Enter an amount'; end if;
  if coalesce(trim(_phone), '') = '' then raise exception 'Enter a phone number'; end if;
  perform pg_advisory_xact_lock(hashtext(_uid::text));
  select min_withdrawal into _min from public.settings;
  if _amount < _min then raise exception 'Minimum withdrawal is %', _min; end if;
  select coalesce(sum(amount), 0) into _balance from public.wallet_transactions where user_id = _uid;
  if _amount > _balance then raise exception 'Not enough balance'; end if;
  insert into public.withdrawals (user_id, amount, phone) values (_uid, _amount, trim(_phone))
  returning id into _id;
  insert into public.wallet_transactions (user_id, type, amount, withdrawal_id)
  values (_uid, 'withdrawal', -_amount, _id);
  return _id;
end $$;
revoke execute on function public.request_withdrawal(numeric, text) from public, anon;
grant execute on function public.request_withdrawal(numeric, text) to authenticated;

create or replace function public.review_withdrawal(_withdrawal_id uuid, _approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  w public.withdrawals;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Admins only'; end if;
  select * into w from public.withdrawals where id = _withdrawal_id and status = 'pending' for update;
  if not found then raise exception 'Withdrawal already reviewed'; end if;
  update public.withdrawals
  set status = case when _approve then 'approved' else 'rejected' end, reviewed_at = now()
  where id = w.id;
  if not _approve then
    insert into public.wallet_transactions (user_id, type, amount, withdrawal_id)
    values (w.user_id, 'withdrawal_refund', w.amount, w.id);
  end if;
end $$;
revoke execute on function public.review_withdrawal(uuid, boolean) from public, anon;
grant execute on function public.review_withdrawal(uuid, boolean) to authenticated;

-- ============ WhatsApp number, shown only after an unlock ============
create or replace function public.get_whatsapp_number(_owner_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select c.whatsapp_number from public.private_contacts c
  where c.user_id = _owner_id
    and (
      _owner_id = auth.uid()
      or exists (select 1 from public.whatsapp_unlocks u
                 where u.buyer_id = auth.uid() and u.owner_id = _owner_id)
    )
$$;
revoke execute on function public.get_whatsapp_number(uuid) from public, anon;
grant execute on function public.get_whatsapp_number(uuid) to authenticated;

-- ============ Messages ============
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index messages_sender_id_idx on public.messages (sender_id, created_at);
create index messages_recipient_id_idx on public.messages (recipient_id, created_at);
grant select, insert on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;
create policy "Read own conversations" on public.messages
  for select to authenticated using (sender_id = auth.uid() or recipient_id = auth.uid());
create policy "Paid members send messages" on public.messages
  for insert to authenticated
  with check (sender_id = auth.uid() and sender_id <> recipient_id and public.is_premium(auth.uid()));
alter publication supabase_realtime add table public.messages;

-- ============ Admin totals ============
create or replace function public.admin_stats()
returns table (total_users bigint, total_revenue numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Admins only'; end if;
  return query select
    (select count(*) from public.profiles p where not public.has_role(p.id, 'admin')),
    (select coalesce(sum(amount), 0) from public.payments where status = 'success');
end $$;
revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

-- ============ Profile pictures ============
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
on conflict (id) do nothing;
create policy "Members upload own avatar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Members replace own avatar" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Members delete own avatar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

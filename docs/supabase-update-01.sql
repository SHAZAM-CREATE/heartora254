-- heartora254 update 01: paid in-app audio and video calls.
-- Run this whole script once in your existing Supabase SQL Editor after supabase-setup.sql.
-- One unlock payment buys one completed call. Declined/missed calls release the credit.

-- Member-controlled call prices.
alter table public.profiles
  add column audio_call_unlock_price numeric(12,2) not null default 100 check (audio_call_unlock_price >= 0),
  add column video_call_unlock_price numeric(12,2) not null default 200 check (video_call_unlock_price >= 0);
grant update (audio_call_unlock_price, video_call_unlock_price) on public.profiles to authenticated;

-- Payment and wallet categories for the two call types.
alter table public.payments drop constraint payments_kind_check;
alter table public.payments add constraint payments_kind_check
  check (kind in ('premium', 'whatsapp_unlock', 'audio_call_unlock', 'video_call_unlock'));
alter table public.wallet_transactions drop constraint wallet_transactions_type_check;
alter table public.wallet_transactions add constraint wallet_transactions_type_check
  check (type in ('whatsapp_unlock', 'audio_call_unlock', 'video_call_unlock', 'referral', 'withdrawal', 'withdrawal_refund'));

-- Each row is one paid call credit. A call keeps unlock_id only once answered;
-- declined, missed or cancelled ringing calls release it for another attempt.
create table public.call_unlocks (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('audio', 'video')),
  payment_id uuid not null unique references public.payments(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index call_unlocks_buyer_owner_kind_idx on public.call_unlocks (buyer_id, owner_id, kind, created_at);
create index call_unlocks_owner_id_idx on public.call_unlocks (owner_id);
grant select on public.call_unlocks to authenticated;
grant all on public.call_unlocks to service_role;
alter table public.call_unlocks enable row level security;
create policy "Read own call unlocks" on public.call_unlocks
  for select to authenticated using (buyer_id = auth.uid() or owner_id = auth.uid());

create table public.calls (
  id uuid primary key default gen_random_uuid(),
  caller_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('audio', 'video')),
  status text not null default 'ringing' check (status in ('ringing', 'active', 'ended', 'declined', 'missed')),
  unlock_id uuid references public.call_unlocks(id) on delete set null,
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz,
  check (caller_id <> receiver_id)
);
create unique index calls_unlock_id_unique on public.calls (unlock_id) where unlock_id is not null;
create index calls_caller_id_idx on public.calls (caller_id, created_at);
create index calls_receiver_id_idx on public.calls (receiver_id, created_at);
grant select on public.calls to authenticated;
grant all on public.calls to service_role;
alter table public.calls enable row level security;
create policy "Read own calls" on public.calls
  for select to authenticated using (caller_id = auth.uid() or receiver_id = auth.uid());

-- True for admins, free calls, or an unused paid credit for this exact call type.
create or replace function public.has_call_access(_buyer_id uuid, _owner_id uuid, _kind text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  _free boolean;
begin
  if _kind not in ('audio', 'video') or _buyer_id is null or _owner_id is null or _buyer_id = _owner_id then
    return false;
  end if;
  if public.has_role(_buyer_id, 'admin') then return true; end if;
  if not public.is_premium(_buyer_id) then return false; end if;
  select case when _kind = 'video' then video_call_unlock_price <= 0 else audio_call_unlock_price <= 0 end
    into _free from public.profiles where id = _owner_id;
  if coalesce(_free, false) then return true; end if;
  return exists (
    select 1 from public.call_unlocks u
    where u.buyer_id = _buyer_id and u.owner_id = _owner_id and u.kind = _kind
      and not exists (select 1 from public.calls c where c.unlock_id = u.id)
  );
end $$;
revoke execute on function public.has_call_access(uuid, uuid, text) from public, anon;
grant execute on function public.has_call_access(uuid, uuid, text) to authenticated, service_role;

-- Atomically reserves one credit and starts ringing. Free/admin calls need no credit.
create or replace function public.start_call(_receiver_id uuid, _kind text)
returns public.calls language plpgsql security definer set search_path = public as $$
declare
  _caller_id uuid := auth.uid();
  _unlock_id uuid;
  _call public.calls;
begin
  if _caller_id is null then raise exception 'Not signed in'; end if;
  -- Abandoned ringing calls older than one minute release their reservations without polling.
  update public.calls set status = 'missed', ended_at = now(), unlock_id = null
  where status = 'ringing' and created_at <= now() - interval '1 minute';
  if not public.has_call_access(_caller_id, _receiver_id, _kind) then
    raise exception 'Pay to unlock this call type first';
  end if;
  select u.id into _unlock_id from public.call_unlocks u
  where u.buyer_id = _caller_id and u.owner_id = _receiver_id and u.kind = _kind
    and not exists (select 1 from public.calls c where c.unlock_id = u.id)
  order by u.created_at limit 1 for update;
  insert into public.calls (caller_id, receiver_id, kind, unlock_id)
  values (_caller_id, _receiver_id, _kind, _unlock_id) returning * into _call;
  return _call;
end $$;
revoke execute on function public.start_call(uuid, text) from public, anon;
grant execute on function public.start_call(uuid, text) to authenticated;

-- Only the receiver can answer, and only while the invitation is still fresh.
create or replace function public.accept_call(_call_id uuid)
returns public.calls language plpgsql security definer set search_path = public as $$
declare
  _call public.calls;
begin
  select * into _call from public.calls where id = _call_id for update;
  if not found or _call.receiver_id <> auth.uid() then raise exception 'Call not found'; end if;
  if _call.status <> 'ringing' then raise exception 'This call is no longer ringing'; end if;
  if _call.created_at <= now() - interval '1 minute' then
    update public.calls set status = 'missed', ended_at = now(), unlock_id = null where id = _call_id;
    raise exception 'This call has expired';
  end if;
  update public.calls set status = 'active', answered_at = now() where id = _call_id returning * into _call;
  return _call;
end $$;
revoke execute on function public.accept_call(uuid) from public, anon;
grant execute on function public.accept_call(uuid) to authenticated;

-- Ending an active call spends its credit. Ending a ringing call releases it.
create or replace function public.finish_call(_call_id uuid, _status text)
returns void language plpgsql security definer set search_path = public as $$
declare
  _call public.calls;
begin
  if _status not in ('ended', 'declined', 'missed') then raise exception 'Invalid call status'; end if;
  select * into _call from public.calls where id = _call_id for update;
  if not found or auth.uid() not in (_call.caller_id, _call.receiver_id) then raise exception 'Call not found'; end if;
  if _call.status in ('ended', 'declined', 'missed') then return; end if;
  update public.calls set
    status = case when _call.status = 'active' then 'ended' else _status end,
    ended_at = now(),
    unlock_id = case when _call.status = 'active' then _call.unlock_id else null end
  where id = _call.id;
end $$;
revoke execute on function public.finish_call(uuid, text) from public, anon;
grant execute on function public.finish_call(uuid, text) to authenticated;

-- WebRTC connection details are visible only to the two call participants.
create table public.call_signals (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null references public.calls(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  signal_type text not null check (signal_type in ('offer', 'answer', 'ice')),
  payload jsonb not null check (pg_column_size(payload) <= 30000),
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);
create index call_signals_recipient_id_idx on public.call_signals (recipient_id, created_at);
create index call_signals_call_id_idx on public.call_signals (call_id, created_at);
grant select, insert on public.call_signals to authenticated;
grant all on public.call_signals to service_role;
alter table public.call_signals enable row level security;
create policy "Read own call signals" on public.call_signals
  for select to authenticated using (
    exists (select 1 from public.calls c where c.id = call_id and auth.uid() in (c.caller_id, c.receiver_id))
  );
create policy "Send signals to call participant" on public.call_signals
  for insert to authenticated with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.calls c
      where c.id = call_id and c.status in ('ringing', 'active')
        and ((c.caller_id = auth.uid() and c.receiver_id = recipient_id)
          or (c.receiver_id = auth.uid() and c.caller_id = recipient_id))
    )
  );
alter publication supabase_realtime add table public.calls;
alter publication supabase_realtime add table public.call_signals;

-- PayHero completion remains the only path that credits money or creates call credit.
create or replace function public.complete_payment(_payment_id uuid, _provider_reference text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  p public.payments;
  _referrer uuid;
  _percent numeric;
  _unlock_id uuid;
  _call_kind text;
begin
  select * into p from public.payments where id = _payment_id and status = 'pending' for update;
  if not found then return false; end if;
  update public.payments set status = 'success', completed_at = now(),
    provider_reference = coalesce(_provider_reference, provider_reference) where id = p.id;

  if p.kind = 'premium' then
    update public.profiles set premium_paid = true where id = p.user_id returning referred_by into _referrer;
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
    on conflict (buyer_id, owner_id) do nothing returning id into _unlock_id;
    if _unlock_id is not null then
      insert into public.wallet_transactions (user_id, type, amount, payment_id)
      values (p.target_user_id, 'whatsapp_unlock', p.amount, p.id);
    end if;
  elsif p.kind in ('audio_call_unlock', 'video_call_unlock') and p.target_user_id is not null
        and exists (select 1 from public.profiles where id = p.target_user_id)
        and exists (select 1 from public.profiles where id = p.user_id) then
    _call_kind := case when p.kind = 'video_call_unlock' then 'video' else 'audio' end;
    insert into public.call_unlocks (buyer_id, owner_id, kind, payment_id)
    values (p.user_id, p.target_user_id, _call_kind, p.id);
    insert into public.wallet_transactions (user_id, type, amount, payment_id)
    values (p.target_user_id, p.kind, p.amount, p.id);
  end if;
  return true;
end $$;
revoke execute on function public.complete_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.complete_payment(uuid, text) to service_role;

-- Run after supabase-setup.sql and supabase-update-01.sql on a disposable test database only.
\set ON_ERROR_STOP on
insert into auth.users (id,email,email_confirmed_at,raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','josephkinyua1235@gmail.com',now(),'{"name":"Admin"}'),
 ('00000000-0000-0000-0000-0000000000b1','owner@example.com',now(),'{"name":"Amina","age":"25","location":"Nairobi"}'),
 ('00000000-0000-0000-0000-0000000000c1','caller@example.com',now(),'{"name":"Brian","age":"28","location":"Mombasa"}');
update public.profiles set premium_paid = true where id in (
 '00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000c1');
update public.profiles set audio_call_unlock_price = 125, video_call_unlock_price = 250
where id = '00000000-0000-0000-0000-0000000000b1';

-- A 125 KSh audio payment credits the owner once and does not unlock video.
insert into public.payments (id,user_id,kind,target_user_id,amount,phone) values
 ('00000000-0000-0000-0000-0000000000d3','00000000-0000-0000-0000-0000000000c1','audio_call_unlock','00000000-0000-0000-0000-0000000000b1',125,'0711');
select public.complete_payment('00000000-0000-0000-0000-0000000000d3');
select public.complete_payment('00000000-0000-0000-0000-0000000000d3');
select public.has_call_access('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000b1','audio') as audio_ready;
select not public.has_call_access('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000b1','video') as video_still_locked;

-- Answering spends the reserved credit.
set role authenticated;
set request.jwt.sub = '00000000-0000-0000-0000-0000000000c1';
select id as call_id from public.start_call('00000000-0000-0000-0000-0000000000b1','audio') \gset
set request.jwt.sub = '00000000-0000-0000-0000-0000000000b1';
select status as answered_status from public.accept_call(:'call_id');
select public.finish_call(:'call_id','ended');
set request.jwt.sub = '00000000-0000-0000-0000-0000000000c1';
select not public.has_call_access('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000b1','audio') as answered_credit_spent;
reset role;

-- A second payment is required, but declining releases that credit for a retry.
insert into public.payments (id,user_id,kind,target_user_id,amount,phone) values
 ('00000000-0000-0000-0000-0000000000d4','00000000-0000-0000-0000-0000000000c1','audio_call_unlock','00000000-0000-0000-0000-0000000000b1',125,'0711');
select public.complete_payment('00000000-0000-0000-0000-0000000000d4');
set role authenticated;
set request.jwt.sub = '00000000-0000-0000-0000-0000000000c1';
select id as declined_call_id from public.start_call('00000000-0000-0000-0000-0000000000b1','audio') \gset
set request.jwt.sub = '00000000-0000-0000-0000-0000000000b1';
select public.finish_call(:'declined_call_id','declined');
set request.jwt.sub = '00000000-0000-0000-0000-0000000000c1';
select public.has_call_access('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000b1','audio') as declined_credit_available;
select id as reused_call_id from public.start_call('00000000-0000-0000-0000-0000000000b1','audio') \gset
set request.jwt.sub = '00000000-0000-0000-0000-0000000000b1';
select status as reused_answer_status from public.accept_call(:'reused_call_id');
select public.finish_call(:'reused_call_id','ended');
reset role;

-- Video has its own 250 KSh payment and wallet category.
insert into public.payments (id,user_id,kind,target_user_id,amount,phone) values
 ('00000000-0000-0000-0000-0000000000d5','00000000-0000-0000-0000-0000000000c1','video_call_unlock','00000000-0000-0000-0000-0000000000b1',250,'0711');
select public.complete_payment('00000000-0000-0000-0000-0000000000d5');

do $$
begin
  if (select sum(amount) from public.wallet_transactions
      where user_id = '00000000-0000-0000-0000-0000000000b1'
        and type in ('audio_call_unlock','video_call_unlock')) <> 500 then
    raise exception 'Expected 500 total call earnings';
  end if;
  if (select count(*) from public.wallet_transactions
      where type = 'audio_call_unlock' and payment_id = '00000000-0000-0000-0000-0000000000d3') <> 1 then
    raise exception 'Duplicate audio credit';
  end if;
  if public.has_call_access('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000b1','audio') then
    raise exception 'An answered audio call did not spend its credit';
  end if;
  if not public.has_call_access('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000b1','video') then
    raise exception 'Video credit should remain available';
  end if;
  if exists (select 1 from public.calls where status in ('ringing','active')) then
    raise exception 'Test calls did not finish';
  end if;
end $$;

\set ON_ERROR_STOP on
insert into auth.users (id,email,email_confirmed_at,raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','JosephKinyua1235@gmail.com',null,'{"name":"Admin"}'),
 ('00000000-0000-0000-0000-0000000000b1','a@x.co',now(),'{"name":"Amina","age":"25","location":"Nairobi","whatsapp_number":"0700"}');
select count(*) as admin_before_confirm from user_roles where role='admin';
update auth.users set email_confirmed_at=now() where id='00000000-0000-0000-0000-0000000000a1';
select count(*) as admin_after_confirm from user_roles where role='admin';
insert into auth.users (id,email,email_confirmed_at,raw_user_meta_data)
 select '00000000-0000-0000-0000-0000000000c1','b@x.co',now(), jsonb_build_object('name','Brian','age','17','ref',lower(referral_code)) from profiles where name='Amina';
select name, age, referred_by is not null as referred from profiles order by name;
update settings set premium_fee=300;
insert into payments (id,user_id,kind,amount,phone) values ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000c1','premium',300,'0711');
select complete_payment('00000000-0000-0000-0000-0000000000d1') as first, complete_payment('00000000-0000-0000-0000-0000000000d1') as second;
insert into payments (id,user_id,kind,target_user_id,amount,phone) values ('00000000-0000-0000-0000-0000000000d2','00000000-0000-0000-0000-0000000000c1','whatsapp_unlock','00000000-0000-0000-0000-0000000000b1',100,'0711');
select complete_payment('00000000-0000-0000-0000-0000000000d2');
select type, amount from wallet_transactions order by type;
-- as Brian (paid): sees Amina, not admin; gets whatsapp
set role authenticated; set request.jwt.sub='00000000-0000-0000-0000-0000000000c1';
select name from profiles order by name;
select get_whatsapp_number('00000000-0000-0000-0000-0000000000b1') as wa;
select count(*) as contacts_visible from private_contacts;
\set ON_ERROR_STOP off
update profiles set premium_paid=true where id=auth.uid();
select request_withdrawal(10,'0711');
-- as Amina (unpaid): sees only self; balance 250; withdraw
set request.jwt.sub='00000000-0000-0000-0000-0000000000b1';
select name from profiles; select wallet_balance();
select request_withdrawal(100,'0700');
select request_withdrawal(600,'0700') is not null as w_ok;
select request_withdrawal(250,'0700') is not null as w_ok2;
select wallet_balance();
select review_withdrawal((select id from withdrawals limit 1), false);
select * from admin_stats();
set request.jwt.sub='00000000-0000-0000-0000-0000000000a1';
select review_withdrawal((select id from withdrawals limit 1), false);
select * from admin_stats();
select count(*) as admin_sees from profiles;
set request.jwt.sub='00000000-0000-0000-0000-0000000000b1'; select wallet_balance();

-- Promove um usuário JÁ CRIADO a superadministrador.
-- 1) No painel do Supabase: Authentication > Users > Add user (marque "Auto Confirm User").
-- 2) Rode este SQL no SQL Editor trocando o e-mail.
insert into public.platform_admins (user_id)
select id from auth.users where lower(email) = lower('SEU-EMAIL@exemplo.com')
on conflict do nothing
returning user_id;

-- =============================================================================
-- Etapa 1 — Fundação
-- Multi-tenant (clinic_id em tudo), papéis, convites, auditoria e RLS.
--
-- Regras gerais:
--   * Toda tabela tem RLS ligado.
--   * O app (chave anon/authenticated) só LÊ tabelas; toda escrita passa por
--     funções RPC "security definer" que validam permissão e gravam auditoria.
--   * O superadmin NÃO tem acesso a dados pessoais de membros/clientes das
--     clínicas; ele só enxerga cadastro da clínica e contagens agregadas.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.clinic_status as enum ('active', 'suspended');
create type public.clinic_role   as enum ('owner', 'admin', 'reception', 'professional');
create type public.member_status as enum ('active', 'disabled');

-- -----------------------------------------------------------------------------
-- Utilitários internos (schema private, não exposto pela API)
-- -----------------------------------------------------------------------------
create or replace function private.reserved_slugs()
returns text[] language sql immutable set search_path = '' as $$
  select array[
    'www','admin','app','api','painel','suporte','ajuda','help','status','blog',
    'mail','email','smtp','ftp','static','assets','cdn','auth','login','entrar',
    'cadastro','conta','sistema','plataforma','superadmin','root','dev','staging',
    'teste','test','demo','docs','clinica','clinicas'
  ]::text[];
$$;

create or replace function private.is_valid_slug(p_slug text)
returns boolean language sql immutable set search_path = '' as $$
  select p_slug ~ '^[a-z0-9]([a-z0-9-]{1,38})[a-z0-9]$'
     and position('--' in p_slug) = 0
     and not (p_slug = any (private.reserved_slugs()));
$$;

create or replace function private.hash_token(p_token text)
returns text language sql immutable set search_path = '' as $$
  select encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;

create or replace function private.new_token()
returns text language sql volatile set search_path = '' as $$
  select encode(extensions.gen_random_bytes(32), 'hex');
$$;

create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Tabelas
-- -----------------------------------------------------------------------------
create table public.clinics (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (private.is_valid_slug(slug)),
  name             text not null check (char_length(btrim(name)) between 2 and 120),
  status           public.clinic_status not null default 'active',
  timezone         text not null default 'America/Sao_Paulo',
  contact_email    text check (contact_email is null or contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone    text check (contact_phone is null or contact_phone ~ '^\+?[0-9]{10,15}$'),
  suspended_at     timestamptz,
  suspended_reason text,
  created_by       uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
comment on table public.clinics is 'Tenant: cada clínica da plataforma.';

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text check (full_name is null or char_length(btrim(full_name)) between 2 and 120),
  phone      text check (phone is null or phone ~ '^\+?[0-9]{10,15}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'Dados básicos de quem usa o sistema (equipe e superadmin).';

create table public.platform_admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on table public.platform_admins is 'Superadministradores. Alterada só via SQL, nunca pelo app.';

create table public.clinic_members (
  id         uuid primary key default gen_random_uuid(),
  clinic_id  uuid not null references public.clinics (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       public.clinic_role not null,
  status     public.member_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clinic_id, user_id)
);
create index clinic_members_user_idx on public.clinic_members (user_id);
create index clinic_members_clinic_idx on public.clinic_members (clinic_id);

create table public.clinic_invitations (
  id          uuid primary key default gen_random_uuid(),
  clinic_id   uuid not null references public.clinics (id) on delete cascade,
  email       text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role        public.clinic_role not null,
  token_hash  text not null unique,
  expires_at  timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at  timestamptz,
  invited_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index clinic_invitations_clinic_idx on public.clinic_invitations (clinic_id);
create unique index clinic_invitations_one_pending
  on public.clinic_invitations (clinic_id, email)
  where accepted_at is null and revoked_at is null;

create table public.audit_logs (
  id         bigint generated always as identity primary key,
  scope      text not null check (scope in ('platform', 'clinic')),
  clinic_id  uuid references public.clinics (id) on delete set null,
  actor_id   uuid references auth.users (id) on delete set null,
  action     text not null,
  entity     text,
  entity_id  text,
  metadata   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_clinic_idx on public.audit_logs (clinic_id, created_at desc);
create index audit_logs_scope_idx on public.audit_logs (scope, created_at desc);

create trigger clinics_updated_at before update on public.clinics
  for each row execute function private.set_updated_at();
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger clinic_members_updated_at before update on public.clinic_members
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Auditoria (só funções internas escrevem)
-- -----------------------------------------------------------------------------
create or replace function private.audit(
  p_scope text, p_clinic_id uuid, p_action text,
  p_entity text default null, p_entity_id text default null,
  p_metadata jsonb default '{}'::jsonb
) returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs (scope, clinic_id, actor_id, action, entity, entity_id, metadata)
  values (p_scope, p_clinic_id, auth.uid(), p_action, p_entity, p_entity_id, coalesce(p_metadata, '{}'::jsonb));
$$;

-- Auditoria é somente inserção: bloqueia UPDATE/DELETE até para o dono do banco via API.
create or replace function private.audit_logs_immutable()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'audit_logs é somente inserção' using errcode = '42501';
end;
$$;
create trigger audit_logs_no_update before update or delete on public.audit_logs
  for each row execute function private.audit_logs_immutable();

-- -----------------------------------------------------------------------------
-- Perfil criado automaticamente no cadastro do usuário
-- -----------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_name text := nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '');
begin
  insert into public.profiles (id, full_name)
  values (new.id, case when char_length(v_name) between 2 and 120 then v_name end)
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Funções de permissão (usadas nas políticas e pelo app)
-- -----------------------------------------------------------------------------
create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create or replace function public.is_clinic_member(p_clinic_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.clinic_members m
    join public.clinics c on c.id = m.clinic_id
    where m.clinic_id = p_clinic_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and c.status = 'active'
  );
$$;

create or replace function public.has_clinic_role(p_clinic_id uuid, p_roles public.clinic_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.clinic_members m
    join public.clinics c on c.id = m.clinic_id
    where m.clinic_id = p_clinic_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and c.status = 'active'
      and m.role = any (p_roles)
  );
$$;

create or replace function private.require_platform_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_platform_admin() then
    raise exception 'Acesso restrito ao superadministrador.' using errcode = '42501';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Regra: toda clínica mantém pelo menos um proprietário ativo
-- -----------------------------------------------------------------------------
create or replace function private.ensure_active_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and old.status = 'active'
     and exists (select 1 from public.clinics where id = old.clinic_id)
     and not exists (
       select 1 from public.clinic_members
       where clinic_id = old.clinic_id and role = 'owner' and status = 'active'
     ) then
    raise exception 'A clínica precisa ter pelo menos um proprietário ativo.' using errcode = 'P0001';
  end if;
  return null;
end;
$$;
create trigger clinic_members_keep_owner after update or delete on public.clinic_members
  for each row execute function private.ensure_active_owner();

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.clinics            enable row level security;
alter table public.profiles           enable row level security;
alter table public.platform_admins    enable row level security;
alter table public.clinic_members     enable row level security;
alter table public.clinic_invitations enable row level security;
alter table public.audit_logs         enable row level security;

-- Defesa em profundidade: nenhuma escrita direta pela API, só leitura via RLS.
revoke all on public.clinics, public.profiles, public.platform_admins,
              public.clinic_members, public.clinic_invitations, public.audit_logs
  from anon, authenticated;
grant select on public.clinics, public.profiles, public.platform_admins,
                public.clinic_members, public.clinic_invitations, public.audit_logs
  to authenticated;

-- clinics: membros veem a própria; superadmin vê o cadastro de todas.
create policy clinics_select on public.clinics for select to authenticated
  using (public.is_platform_admin() or public.is_clinic_member(id));

-- profiles: o próprio perfil e o de colegas de uma clínica em comum.
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.clinic_members other
      where other.user_id = profiles.id
        and public.is_clinic_member(other.clinic_id)
    )
  );

-- platform_admins: cada um só vê a própria linha.
create policy platform_admins_select on public.platform_admins for select to authenticated
  using (user_id = (select auth.uid()));

-- clinic_members: membros ativos veem a equipe da própria clínica.
create policy clinic_members_select on public.clinic_members for select to authenticated
  using (public.is_clinic_member(clinic_id));

-- clinic_invitations: só proprietário e administrador.
create policy clinic_invitations_select on public.clinic_invitations for select to authenticated
  using (public.has_clinic_role(clinic_id, array['owner','admin']::public.clinic_role[]));

-- audit_logs: proprietário/administrador veem a da clínica; superadmin vê a da plataforma.
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (
    (clinic_id is not null and public.has_clinic_role(clinic_id, array['owner','admin']::public.clinic_role[]))
    or (scope = 'platform' and public.is_platform_admin())
  );

-- =============================================================================
-- RPCs — Plataforma (superadmin)
-- =============================================================================

-- Cria a clínica e o convite do proprietário numa única transação.
create or replace function public.create_clinic(
  p_name text, p_slug text, p_owner_email text,
  p_contact_email text default null, p_contact_phone text default null
) returns table (clinic_id uuid, invitation_token text)
language plpgsql security definer set search_path = '' as $$
declare
  v_clinic uuid;
  v_token  text := private.new_token();
  v_email  text := lower(btrim(p_owner_email));
  v_slug   text := lower(btrim(p_slug));
begin
  perform private.require_platform_admin();

  if not private.is_valid_slug(v_slug) then
    raise exception 'Endereço inválido ou reservado.' using errcode = '22023';
  end if;
  if exists (select 1 from public.clinics where slug = v_slug) then
    raise exception 'Este endereço já está em uso.' using errcode = '23505';
  end if;

  insert into public.clinics (name, slug, contact_email, contact_phone, created_by)
  values (btrim(p_name), v_slug, nullif(lower(btrim(p_contact_email)), ''),
          nullif(btrim(p_contact_phone), ''), auth.uid())
  returning id into v_clinic;

  insert into public.clinic_invitations (clinic_id, email, role, token_hash, invited_by)
  values (v_clinic, v_email, 'owner', private.hash_token(v_token), auth.uid());

  perform private.audit('platform', v_clinic, 'clinic.created', 'clinic', v_clinic::text,
                        jsonb_build_object('slug', v_slug, 'name', btrim(p_name)));
  perform private.audit('platform', v_clinic, 'invitation.created', 'clinic_invitation', null,
                        jsonb_build_object('role', 'owner', 'email', v_email));

  return query select v_clinic, v_token;
end;
$$;

create or replace function public.admin_update_clinic(
  p_clinic_id uuid, p_name text, p_slug text,
  p_contact_email text default null, p_contact_phone text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_slug text := lower(btrim(p_slug));
  v_old  public.clinics;
begin
  perform private.require_platform_admin();
  select * into v_old from public.clinics where id = p_clinic_id for update;
  if not found then
    raise exception 'Clínica não encontrada.' using errcode = 'P0002';
  end if;
  if not private.is_valid_slug(v_slug) then
    raise exception 'Endereço inválido ou reservado.' using errcode = '22023';
  end if;
  if exists (select 1 from public.clinics where slug = v_slug and id <> p_clinic_id) then
    raise exception 'Este endereço já está em uso.' using errcode = '23505';
  end if;

  update public.clinics
     set name = btrim(p_name), slug = v_slug,
         contact_email = nullif(lower(btrim(p_contact_email)), ''),
         contact_phone = nullif(btrim(p_contact_phone), '')
   where id = p_clinic_id;

  perform private.audit('platform', p_clinic_id, 'clinic.updated', 'clinic', p_clinic_id::text,
    jsonb_build_object('old_slug', v_old.slug, 'new_slug', v_slug,
                       'old_name', v_old.name, 'new_name', btrim(p_name)));
end;
$$;

create or replace function public.set_clinic_status(
  p_clinic_id uuid, p_status public.clinic_status, p_reason text default null
) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if p_status = 'suspended' and coalesce(btrim(p_reason), '') = '' then
    raise exception 'Informe o motivo da suspensão.' using errcode = '22023';
  end if;

  update public.clinics
     set status = p_status,
         suspended_at = case when p_status = 'suspended' then now() end,
         suspended_reason = case when p_status = 'suspended' then btrim(p_reason) end
   where id = p_clinic_id;
  if not found then
    raise exception 'Clínica não encontrada.' using errcode = 'P0002';
  end if;

  perform private.audit('platform', p_clinic_id,
    case when p_status = 'suspended' then 'clinic.suspended' else 'clinic.reactivated' end,
    'clinic', p_clinic_id::text, jsonb_build_object('reason', p_reason));
end;
$$;

-- Novo convite de proprietário (ex.: link perdido). Revoga o pendente anterior do mesmo e-mail.
create or replace function public.admin_create_owner_invitation(p_clinic_id uuid, p_email text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_token text := private.new_token();
  v_email text := lower(btrim(p_email));
begin
  perform private.require_platform_admin();
  if not exists (select 1 from public.clinics where id = p_clinic_id) then
    raise exception 'Clínica não encontrada.' using errcode = 'P0002';
  end if;

  update public.clinic_invitations set revoked_at = now()
   where clinic_id = p_clinic_id and email = v_email
     and accepted_at is null and revoked_at is null;

  insert into public.clinic_invitations (clinic_id, email, role, token_hash, invited_by)
  values (p_clinic_id, v_email, 'owner', private.hash_token(v_token), auth.uid());

  perform private.audit('platform', p_clinic_id, 'invitation.created', 'clinic_invitation', null,
                        jsonb_build_object('role', 'owner', 'email', v_email));
  return v_token;
end;
$$;

-- Lista para o superadmin: cadastro + contagens agregadas, sem dados pessoais.
create or replace function public.admin_list_clinics()
returns table (
  id uuid, slug text, name text, status public.clinic_status,
  contact_email text, contact_phone text,
  suspended_at timestamptz, suspended_reason text, created_at timestamptz,
  active_members bigint, pending_invitations bigint
) language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query
    select c.id, c.slug, c.name, c.status, c.contact_email, c.contact_phone,
           c.suspended_at, c.suspended_reason, c.created_at,
           (select count(*) from public.clinic_members m
             where m.clinic_id = c.id and m.status = 'active'),
           (select count(*) from public.clinic_invitations i
             where i.clinic_id = c.id and i.accepted_at is null
               and i.revoked_at is null and i.expires_at > now())
      from public.clinics c
     order by c.created_at desc;
end;
$$;

-- =============================================================================
-- RPCs — Clínica
-- =============================================================================

-- Contexto do usuário logado numa clínica (pelo slug do subdomínio).
create or replace function public.get_my_clinic_context(p_slug text)
returns table (
  clinic_id uuid, slug text, name text, clinic_status public.clinic_status,
  role public.clinic_role, member_status public.member_status
) language sql stable security definer set search_path = '' as $$
  select c.id, c.slug, c.name, c.status, m.role, m.status
    from public.clinics c
    join public.clinic_members m on m.clinic_id = c.id and m.user_id = auth.uid()
   where c.slug = lower(p_slug);
$$;

-- Dados públicos mínimos da clínica (página pública / login).
create or replace function public.get_public_clinic(p_slug text)
returns table (slug text, name text, status public.clinic_status)
language sql stable security definer set search_path = '' as $$
  select c.slug, c.name, c.status from public.clinics c where c.slug = lower(p_slug);
$$;

create or replace function public.update_clinic_profile(
  p_clinic_id uuid, p_name text, p_contact_email text, p_contact_phone text, p_timezone text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_clinic_role(p_clinic_id, array['owner','admin']::public.clinic_role[]) then
    raise exception 'Sem permissão para editar a clínica.' using errcode = '42501';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'Fuso horário inválido.' using errcode = '22023';
  end if;

  update public.clinics
     set name = btrim(p_name),
         contact_email = nullif(lower(btrim(p_contact_email)), ''),
         contact_phone = nullif(btrim(p_contact_phone), ''),
         timezone = p_timezone
   where id = p_clinic_id;

  perform private.audit('clinic', p_clinic_id, 'clinic.profile_updated', 'clinic', p_clinic_id::text,
    jsonb_build_object('name', btrim(p_name), 'timezone', p_timezone));
end;
$$;

create or replace function public.create_invitation(
  p_clinic_id uuid, p_email text, p_role public.clinic_role
) returns text language plpgsql security definer set search_path = '' as $$
declare
  v_token text := private.new_token();
  v_email text := lower(btrim(p_email));
  v_is_owner boolean := public.has_clinic_role(p_clinic_id, array['owner']::public.clinic_role[]);
begin
  if not public.has_clinic_role(p_clinic_id, array['owner','admin']::public.clinic_role[]) then
    raise exception 'Sem permissão para convidar membros.' using errcode = '42501';
  end if;
  if p_role = 'owner' and not v_is_owner then
    raise exception 'Somente o proprietário pode convidar outro proprietário.' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.clinic_members m join auth.users u on u.id = m.user_id
     where m.clinic_id = p_clinic_id and lower(u.email) = v_email and m.status = 'active'
  ) then
    raise exception 'Esta pessoa já é membro ativo da clínica.' using errcode = '23505';
  end if;

  update public.clinic_invitations set revoked_at = now()
   where clinic_id = p_clinic_id and email = v_email
     and accepted_at is null and revoked_at is null;

  insert into public.clinic_invitations (clinic_id, email, role, token_hash, invited_by)
  values (p_clinic_id, v_email, p_role, private.hash_token(v_token), auth.uid());

  perform private.audit('clinic', p_clinic_id, 'invitation.created', 'clinic_invitation', null,
                        jsonb_build_object('role', p_role, 'email', v_email));
  return v_token;
end;
$$;

create or replace function public.revoke_invitation(p_invitation_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_inv public.clinic_invitations;
begin
  select * into v_inv from public.clinic_invitations where id = p_invitation_id;
  if not found
     or not public.has_clinic_role(v_inv.clinic_id, array['owner','admin']::public.clinic_role[]) then
    raise exception 'Convite não encontrado.' using errcode = 'P0002';
  end if;
  if v_inv.role = 'owner'
     and not public.has_clinic_role(v_inv.clinic_id, array['owner']::public.clinic_role[]) then
    raise exception 'Somente o proprietário pode cancelar convite de proprietário.' using errcode = '42501';
  end if;
  if v_inv.accepted_at is not null or v_inv.revoked_at is not null then
    raise exception 'Este convite não está mais pendente.' using errcode = '22023';
  end if;

  update public.clinic_invitations set revoked_at = now() where id = p_invitation_id;
  perform private.audit('clinic', v_inv.clinic_id, 'invitation.revoked', 'clinic_invitation',
                        p_invitation_id::text, jsonb_build_object('email', v_inv.email));
end;
$$;

-- Informações de um convite a partir do token (o link é a credencial).
create or replace function public.get_invitation(p_token text)
returns table (
  clinic_slug text, clinic_name text, email text, role public.clinic_role,
  state text
) language sql stable security definer set search_path = '' as $$
  select c.slug, c.name, i.email, i.role,
         case
           when i.accepted_at is not null then 'accepted'
           when i.revoked_at  is not null then 'revoked'
           when i.expires_at <= now()     then 'expired'
           when c.status <> 'active'      then 'clinic_suspended'
           else 'pending'
         end
    from public.clinic_invitations i
    join public.clinics c on c.id = i.clinic_id
   where i.token_hash = private.hash_token(p_token);
$$;

create or replace function public.accept_invitation(p_token text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_inv   public.clinic_invitations;
  v_email text;
  v_slug  text;
begin
  if auth.uid() is null then
    raise exception 'Faça login para aceitar o convite.' using errcode = '42501';
  end if;

  select * into v_inv from public.clinic_invitations
   where token_hash = private.hash_token(p_token) for update;
  if not found then
    raise exception 'Convite inválido.' using errcode = 'P0002';
  end if;
  if v_inv.accepted_at is not null or v_inv.revoked_at is not null or v_inv.expires_at <= now() then
    raise exception 'Este convite não está mais válido.' using errcode = '22023';
  end if;

  select slug into v_slug from public.clinics where id = v_inv.clinic_id and status = 'active';
  if v_slug is null then
    raise exception 'Esta clínica está suspensa.' using errcode = '42501';
  end if;

  select lower(email) into v_email from auth.users where id = auth.uid();
  if v_email is distinct from v_inv.email then
    raise exception 'Este convite foi enviado para outro e-mail.' using errcode = '42501';
  end if;

  insert into public.clinic_members (clinic_id, user_id, role, status)
  values (v_inv.clinic_id, auth.uid(), v_inv.role, 'active')
  on conflict (clinic_id, user_id) do update set role = excluded.role, status = 'active';

  update public.clinic_invitations
     set accepted_at = now(), accepted_by = auth.uid()
   where id = v_inv.id;

  perform private.audit('clinic', v_inv.clinic_id, 'invitation.accepted', 'clinic_invitation',
                        v_inv.id::text, jsonb_build_object('role', v_inv.role));
  return v_slug;
end;
$$;

-- Mudar papel e/ou status de um membro, respeitando a hierarquia.
create or replace function public.update_member(
  p_member_id uuid, p_role public.clinic_role, p_status public.member_status
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_target   public.clinic_members;
  v_is_owner boolean;
begin
  select * into v_target from public.clinic_members where id = p_member_id for update;
  if not found
     or not public.has_clinic_role(v_target.clinic_id, array['owner','admin']::public.clinic_role[]) then
    raise exception 'Membro não encontrado.' using errcode = 'P0002';
  end if;
  if v_target.user_id = auth.uid() then
    raise exception 'Você não pode alterar o seu próprio acesso.' using errcode = '42501';
  end if;

  v_is_owner := public.has_clinic_role(v_target.clinic_id, array['owner']::public.clinic_role[]);
  if not v_is_owner then
    -- Administrador: só gerencia recepção e profissionais, e não promove a proprietário.
    if v_target.role in ('owner', 'admin') then
      raise exception 'Somente o proprietário pode alterar proprietários e administradores.' using errcode = '42501';
    end if;
    if p_role = 'owner' then
      raise exception 'Somente o proprietário pode definir outro proprietário.' using errcode = '42501';
    end if;
  end if;

  update public.clinic_members set role = p_role, status = p_status where id = p_member_id;

  perform private.audit('clinic', v_target.clinic_id, 'member.updated', 'clinic_member',
    p_member_id::text,
    jsonb_build_object('old_role', v_target.role, 'new_role', p_role,
                       'old_status', v_target.status, 'new_status', p_status));
end;
$$;

-- Registro de login/logout da equipe (o app chama após autenticar).
create or replace function public.log_auth_event(p_clinic_id uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_action not in ('auth.login', 'auth.logout') then
    raise exception 'Evento inválido.' using errcode = '22023';
  end if;
  if p_clinic_id is null then
    if not public.is_platform_admin() then
      raise exception 'Evento inválido.' using errcode = '42501';
    end if;
    perform private.audit('platform', null, p_action, 'user', auth.uid()::text);
  else
    if not public.is_clinic_member(p_clinic_id) then
      raise exception 'Evento inválido.' using errcode = '42501';
    end if;
    perform private.audit('clinic', p_clinic_id, p_action, 'user', auth.uid()::text);
  end if;
end;
$$;

create or replace function public.update_my_profile(p_full_name text, p_phone text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Não autenticado.' using errcode = '42501';
  end if;
  insert into public.profiles (id, full_name, phone)
  values (auth.uid(), nullif(btrim(p_full_name), ''), nullif(btrim(p_phone), ''))
  on conflict (id) do update set full_name = excluded.full_name, phone = excluded.phone;
end;
$$;

-- Membros da equipe com nome e e-mail (só para membros ativos da clínica).
create or replace function public.list_clinic_members(p_clinic_id uuid)
returns table (
  id uuid, user_id uuid, full_name text, email text,
  role public.clinic_role, status public.member_status, created_at timestamptz
) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_clinic_member(p_clinic_id) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  return query
    select m.id, m.user_id, p.full_name, u.email::text, m.role, m.status, m.created_at
      from public.clinic_members m
      join auth.users u on u.id = m.user_id
      left join public.profiles p on p.id = m.user_id
     where m.clinic_id = p_clinic_id
     order by m.status, m.role, p.full_name nulls last;
end;
$$;

-- -----------------------------------------------------------------------------
-- Permissões de execução
-- -----------------------------------------------------------------------------
revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon;

grant execute on function
  public.is_platform_admin(),
  public.is_clinic_member(uuid),
  public.has_clinic_role(uuid, public.clinic_role[]),
  public.create_clinic(text, text, text, text, text),
  public.admin_update_clinic(uuid, text, text, text, text),
  public.set_clinic_status(uuid, public.clinic_status, text),
  public.admin_create_owner_invitation(uuid, text),
  public.admin_list_clinics(),
  public.get_my_clinic_context(text),
  public.get_public_clinic(text),
  public.update_clinic_profile(uuid, text, text, text, text),
  public.create_invitation(uuid, text, public.clinic_role),
  public.revoke_invitation(uuid),
  public.get_invitation(text),
  public.accept_invitation(text),
  public.update_member(uuid, public.clinic_role, public.member_status),
  public.log_auth_event(uuid, text),
  public.update_my_profile(text, text),
  public.list_clinic_members(uuid)
to authenticated;

grant execute on function public.get_public_clinic(text), public.get_invitation(text) to anon;

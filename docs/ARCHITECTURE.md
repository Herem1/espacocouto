# Arquitetura — Etapa 1

## Visão geral

- **Next.js 16 (App Router)**: um único app atende o site da plataforma, a área do
  superadmin e todas as clínicas. Server Components + Server Actions; nada sensível no navegador.
- **Supabase**: Postgres com RLS em todas as tabelas, Supabase Auth (e-mail e senha),
  sessão em cookies httpOnly via `@supabase/ssr`.
- **Escrita só por funções do banco (RPC `security definer`)**: o app lê tabelas pelo RLS e
  toda escrita passa por funções que validam permissão e gravam auditoria. Os papéis `anon`
  e `authenticated` não têm `insert/update/delete` em nenhuma tabela.

## Subdomínios (`src/proxy.ts`)

O antigo `middleware.ts` chama-se `proxy.ts` no Next.js 16.

| Host | Reescrito para |
| --- | --- |
| `seudominio` / `www.` | rotas normais (`/`) |
| `admin.seudominio` | `/superadmin/...` |
| `<slug>.seudominio` | `/clinica/<slug>/...` |

- `/clinica/*` e `/superadmin/*` acessados diretamente respondem 404.
- `/auth/*`, `/api/*` e `/privacidade` não são reescritos (iguais em todos os hosts).
- O proxy não consulta o banco; o layout `/clinica/[slug]` carrega a clínica (404 / suspensa).
- O proxy renova a sessão do Supabase a cada requisição.
- Previews da Vercel (`*.vercel.app`): com `ALLOW_PREVIEW_TENANT=true`, `?clinica=<slug>` ou
  `?clinica=admin` escolhe a área (fica guardado em cookie).
- A sessão é por subdomínio: login na Clínica A não vale na B. "Sair" encerra só a sessão atual.

## Banco (supabase/migrations)

| Tabela | Função |
| --- | --- |
| `clinics` | tenant (slug, nome, status, fuso, contatos) |
| `profiles` | nome/telefone de quem usa o sistema (criado por trigger no cadastro) |
| `platform_admins` | superadministradores (alterada só via SQL) |
| `clinic_members` | vínculo usuário ↔ clínica com papel e status |
| `clinic_invitations` | convites (token guardado só como hash SHA-256, validade 7 dias) |
| `audit_logs` | registro somente-inserção (trigger bloqueia update/delete) |

Funções de permissão: `is_platform_admin()`, `is_clinic_member(clinic)`, `has_clinic_role(clinic, roles)`.
Clínica suspensa ou membro desativado perdem o acesso na hora (as funções exigem ambos ativos).
Toda clínica mantém pelo menos um proprietário ativo (trigger).

### Padrão para as próximas tabelas

1. `clinic_id uuid not null references clinics` + índice.
2. RLS ligado; políticas com `is_clinic_member` / `has_clinic_role`.
3. **Sem exceção para superadmin** em dados de clientes (LGPD).
4. FKs compostas `(clinic_id, id)` entre tabelas da clínica para impedir referência cruzada.
5. Escrita por RPC com auditoria quando for operação sensível.

## Papéis

| Ação | Superadmin | Proprietário | Administrador | Recepção | Profissional |
| --- | --- | --- | --- | --- | --- |
| Cadastrar/editar/suspender clínicas | ✓ | | | | |
| Ver lista e contagens de clínicas | ✓ | | | | |
| Editar dados da clínica | (cadastro) | ✓ | ✓ | | |
| Convidar membros | só proprietário | todos os papéis | admin, recepção, profissional | | |
| Alterar papel/status | | todos (menos a si) | recepção e profissional | | |
| Ver auditoria | da plataforma | da clínica | da clínica | | |

A mesma matriz está em `src/lib/auth/permissions.ts` (interface) e nas funções SQL (garantia).

## Avisos do Supabase Security Advisor

O advisor aponta as funções RPC `security definer` como executáveis por `authenticated`
(e `get_public_clinic`/`get_invitation` por `anon`). Isso é intencional: é o desenho
"escrita só por função". Cada função valida a permissão do chamador internamente e os
testes em `tests/integration` cobrem as recusas.

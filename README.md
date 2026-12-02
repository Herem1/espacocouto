# Plataforma de agendamento para clínicas (SaaS multi-clínica)

Next.js 16 + TypeScript + Supabase (Postgres, Auth, RLS). Cada clínica tem seu
subdomínio (`clinica-a.seudominio.com.br`) e seus dados isolados no banco.

**Etapa atual: 1 — Fundação** (projeto, banco, multi-tenant, cadastro de clínicas,
autenticação e permissões). Detalhes em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Rodar localmente

Requisitos: Node 22+, Docker (para o Supabase local).

```bash
npm install
npx supabase start          # sobe Postgres/Auth locais e aplica supabase/migrations
cp .env.example .env.local  # preencha com a URL e a chave anon mostradas pelo comando acima
npm run dev
```

Endereços em desenvolvimento (o navegador resolve `*.localhost` sozinho):

| Endereço | Área |
| --- | --- |
| http://localhost:3000 | site da plataforma |
| http://admin.localhost:3000 | superadministrador |
| http://minha-clinica.localhost:3000 | página e painel da clínica `minha-clinica` |

### Criar o superadministrador

1. Supabase > Authentication > Users > **Add user** (marque *Auto Confirm User*).
2. Rode [scripts/make-superadmin.sql](scripts/make-superadmin.sql) no SQL Editor com o e-mail.
3. Entre em `admin.<domínio>/entrar`, cadastre uma clínica e envie o link de convite ao proprietário.

## Testes

```bash
npm run typecheck
npm run lint
npm test                    # unitários (resolução de subdomínio, permissões, validações)
npm run test:db             # banco local: isolamento entre clínicas, papéis, convites, auditoria
SUPABASE_TEST_SERVICE_ROLE_KEY=<chave service_role LOCAL> npm run test:e2e   # navegador, fluxo completo
```

`test:db` e `test:e2e` usam **somente o Supabase local**. Nunca aponte para produção.
Se o Playwright não conseguir baixar o navegador, use `CHROME_PATH=/caminho/do/chrome`.

## Banco de dados

- Migrações em `supabase/migrations/` (fonte da verdade). Para aplicar num projeto remoto:
  `npx supabase link --project-ref <ref>` e `npx supabase db push`.
- Tipos TypeScript: `npm run db:types`.

## Variáveis de ambiente

Veja [.env.example](.env.example). O app usa **apenas** a chave pública (anon/publishable).
A chave `service_role` não é usada pelo app e nunca deve ir para o navegador nem para o repositório.

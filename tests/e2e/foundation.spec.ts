import { expect, test, type Browser, type Page } from "@playwright/test";

/**
 * Fluxo completo da Etapa 1 no navegador, com banco local real:
 * superadmin cadastra clínicas -> proprietário aceita convite -> convida equipe
 * -> permissões por papel -> isolamento entre clínicas -> suspensão.
 *
 * Requer: Supabase local rodando e SUPABASE_SERVICE_ROLE_KEY do ambiente LOCAL
 * (usado só aqui, para criar o superadmin de teste).
 */
const API = process.env.SUPABASE_TEST_URL ?? "http://127.0.0.1:54321";
const SERVICE_KEY = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY ?? "";
const DB_URL = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const run = Date.now().toString(36);
const PASSWORD = "Senha-forte-123";

const host = (sub: string) => `http://${sub}.localhost:3000`;
const slugA = `e2e-a-${run}`;
const slugB = `e2e-b-${run}`;
const superEmail = `super-${run}@teste.local`;
const ownerA = `dono-a-${run}@teste.local`;
const ownerB = `dono-b-${run}@teste.local`;
const recepA = `recep-a-${run}@teste.local`;
const nameA = `Clínica E2E A ${run}`;
const nameB = `Clínica E2E B ${run}`;

async function createSuperadmin() {
  const res = await fetch(`${API}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email: superEmail, password: PASSWORD, email_confirm: true }),
  });
  if (!res.ok) throw new Error(`Falha ao criar superadmin: ${res.status} ${await res.text()}`);
  const user = (await res.json()) as { id: string };
  const { Client } = await import("pg");
  const db = new Client({ connectionString: DB_URL });
  await db.connect();
  await db.query("insert into public.platform_admins (user_id) values ($1)", [user.id]);
  await db.end();
}

async function login(page: Page, url: string, email: string, password = PASSWORD) {
  await page.goto(url);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

async function createClinic(page: Page, name: string, slug: string, owner: string) {
  await page.goto(`${host("admin")}/clinicas/nova`);
  await page.getByLabel("Nome da clínica").fill(name);
  await page.getByLabel("Endereço").fill(slug);
  await page.getByLabel("E-mail do proprietário").fill(owner);
  await page.getByRole("button", { name: "Cadastrar clínica" }).click();
  await expect(page.getByText(`Clínica "${name}" cadastrada.`)).toBeVisible();
  return page.getByTestId("copy-field").inputValue();
}

async function acceptInvite(browser: Browser, link: string, name: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(link);
  await page.getByLabel("Seu nome completo").fill(name);
  await page.getByLabel("Crie uma senha").fill(PASSWORD);
  await page.getByLabel("Repita a senha").fill(PASSWORD);
  await page.getByRole("button", { name: "Criar conta e entrar" }).click();
  await expect(page).toHaveURL(/\/painel$/);
  return page;
}

test.describe.configure({ mode: "serial" });

test("fundação: clínicas, convites, papéis, isolamento e suspensão", async ({ browser }) => {
  test.skip(!SERVICE_KEY, "Defina SUPABASE_TEST_SERVICE_ROLE_KEY (Supabase local).");
  await createSuperadmin();

  // Rotas internas não podem ser acessadas diretamente.
  const anon = await browser.newPage();
  expect((await anon.goto("http://localhost:3000/superadmin"))?.status()).toBe(404);
  expect((await anon.goto(`http://localhost:3000/clinica/${slugA}/painel`))?.status()).toBe(404);

  // Área admin exige superadmin.
  await anon.goto(host("admin"));
  await expect(anon).toHaveURL(/\/entrar$/);

  // Superadmin cadastra duas clínicas.
  const superCtx = await browser.newContext();
  const sa = await superCtx.newPage();
  await login(sa, `${host("admin")}/entrar`, superEmail);
  await expect(sa.getByRole("heading", { name: "Clínicas" })).toBeVisible();
  const inviteA = await createClinic(sa, nameA, slugA, ownerA);
  const inviteB = await createClinic(sa, nameB, slugB, ownerB);
  expect(inviteA).toContain(`${slugA}.localhost:3000/convite/`);

  // Clínica inexistente -> 404; página pública da clínica existente.
  expect((await anon.goto(host(`nao-existe-${run}`)))?.status()).toBe(404);
  await anon.goto(host(slugA));
  await expect(anon.getByRole("heading", { name: nameA })).toBeVisible();

  // Proprietários aceitam convites.
  const ownerAPage = await acceptInvite(browser, inviteA, "Dona Clínica A");
  await expect(ownerAPage.getByText("Proprietário", { exact: true })).toBeVisible();
  await acceptInvite(browser, inviteB, "Dono Clínica B");

  // Convite já usado não serve de novo.
  const reuse = await browser.newPage();
  await reuse.goto(inviteA);
  await expect(reuse.getByText("Este convite já foi usado.")).toBeVisible();

  // Proprietário A edita a clínica e convida a recepção.
  await ownerAPage.getByLabel("Telefone").fill("(11) 98888-7777");
  await ownerAPage.getByRole("button", { name: "Salvar" }).click();
  await expect(ownerAPage.getByText("Dados da clínica salvos.")).toBeVisible();

  await ownerAPage.getByRole("link", { name: "Equipe" }).click();
  await expect(ownerAPage.getByRole("heading", { name: "Equipe" })).toBeVisible();
  await ownerAPage.getByLabel("E-mail", { exact: true }).fill(recepA);
  await ownerAPage.getByLabel("Papel").selectOption("reception");
  await ownerAPage.getByRole("button", { name: "Gerar convite" }).click();
  const recepLink = await ownerAPage.getByTestId("copy-field").inputValue();
  const recepPage = await acceptInvite(browser, recepLink, "Recepção A");

  // Recepção: sem auditoria, sem convidar, sem editar a clínica.
  await expect(recepPage.getByRole("link", { name: "Auditoria" })).toHaveCount(0);
  await expect(recepPage.getByRole("button", { name: "Salvar" })).toHaveCount(0);
  await recepPage.getByRole("link", { name: "Equipe" }).click();
  await expect(recepPage.getByRole("button", { name: "Gerar convite" })).toHaveCount(0);
  await expect(recepPage.getByTestId("member-row")).toHaveCount(2);
  await recepPage.goto(`${host(slugA)}/painel/auditoria`);
  await expect(recepPage.getByText("Página não encontrada")).toBeVisible();

  // Proprietário vê a auditoria.
  await ownerAPage.getByRole("link", { name: "Auditoria" }).click();
  await expect(ownerAPage.getByText("Convite aceito").first()).toBeVisible();

  // Isolamento: proprietário da A não entra na B.
  const cross = await browser.newPage();
  await login(cross, `${host(slugB)}/entrar`, ownerA);
  await expect(cross.getByText("Este usuário não tem acesso a esta clínica.")).toBeVisible();

  // Suspensão bloqueia a equipe; reativação devolve o acesso.
  await sa.goto(host("admin"));
  await sa.getByRole("link", { name: nameA }).click();
  await sa.getByLabel("Motivo da suspensão").fill("Teste automatizado");
  await sa.getByRole("button", { name: "Suspender clínica" }).click();
  await expect(sa.getByText("Clínica suspensa.")).toBeVisible();
  await ownerAPage.goto(`${host(slugA)}/painel`);
  await expect(ownerAPage.getByText("temporariamente indisponível")).toBeVisible();
  await sa.getByRole("button", { name: "Reativar clínica" }).click();
  await expect(sa.getByText("Clínica reativada.")).toBeVisible();
  await ownerAPage.goto(`${host(slugA)}/painel`);
  await expect(ownerAPage.getByRole("heading", { name: "Dados da clínica" })).toBeVisible();

  // Sair encerra a sessão.
  await ownerAPage.getByRole("button", { name: "Sair" }).first().click();
  await expect(ownerAPage).toHaveURL(/\/entrar$/);
  await ownerAPage.goto(`${host(slugA)}/painel`);
  await expect(ownerAPage).toHaveURL(/\/entrar$/);
});

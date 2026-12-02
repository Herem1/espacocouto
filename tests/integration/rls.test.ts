import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Db } from "./db";

/**
 * Isolamento entre clínicas, papéis e regras de negócio no banco.
 * Cenário: Clínica A e Clínica B, cada uma com proprietário, administrador,
 * recepção e profissional; mais um superadmin e um usuário sem vínculo.
 */
let db: Db;
const U: Record<string, string> = {};
let clinicA = "";
let clinicB = "";

async function invite(clinicId: string, email: string, role: string, asUserId: string) {
  await db.asUser(asUserId);
  const [{ token }] = await db.q<{ token: string }>("select public.create_invitation($1, $2, $3) as token", [clinicId, email, role]);
  return token;
}
async function accept(token: string, userId: string) {
  await db.asUser(userId);
  await db.q("select public.accept_invitation($1)", [token]);
}

beforeAll(async () => {
  db = await Db.connect();
});
afterAll(async () => {
  await db.client.end();
});

beforeEach(async () => {
  await db.begin();
  for (const name of ["super", "ownerA", "adminA", "recepA", "profA", "ownerB", "recepB", "outsider"]) {
    U[name] = await db.createUser(`${name.toLowerCase()}@teste.local`, `Teste ${name}`);
  }
  await db.makePlatformAdmin(U.super);

  await db.asUser(U.super);
  const [a] = await db.q<{ clinic_id: string; invitation_token: string }>(
    "select * from public.create_clinic('Clínica A', 'clinica-a', 'ownera@teste.local')",
  );
  const [b] = await db.q<{ clinic_id: string; invitation_token: string }>(
    "select * from public.create_clinic('Clínica B', 'clinica-b', 'ownerb@teste.local')",
  );
  clinicA = a.clinic_id;
  clinicB = b.clinic_id;
  await accept(a.invitation_token, U.ownerA);
  await accept(b.invitation_token, U.ownerB);
  await accept(await invite(clinicA, "admina@teste.local", "admin", U.ownerA), U.adminA);
  await accept(await invite(clinicA, "recepa@teste.local", "reception", U.ownerA), U.recepA);
  await accept(await invite(clinicA, "profa@teste.local", "professional", U.adminA), U.profA);
  await accept(await invite(clinicB, "recepb@teste.local", "reception", U.ownerB), U.recepB);
});

afterEach(async () => {
  await db.rollback();
});

describe("isolamento entre clínicas", () => {
  it("membro da Clínica A só enxerga a Clínica A", async () => {
    await db.asUser(U.recepA);
    const clinics = await db.q<{ slug: string }>("select slug from public.clinics");
    expect(clinics.map((c) => c.slug)).toEqual(["clinica-a"]);
    const members = await db.q<{ clinic_id: string }>("select clinic_id from public.clinic_members");
    expect(new Set(members.map((m) => m.clinic_id))).toEqual(new Set([clinicA]));
  });

  it("membro da Clínica A não lê equipe, convites nem auditoria da B", async () => {
    await db.asUser(U.ownerA);
    expect(await db.q("select 1 from public.clinic_members where clinic_id = $1", [clinicB])).toHaveLength(0);
    expect(await db.q("select 1 from public.clinic_invitations where clinic_id = $1", [clinicB])).toHaveLength(0);
    expect(await db.q("select 1 from public.audit_logs where clinic_id = $1", [clinicB])).toHaveLength(0);
    expect(await db.error("select * from public.list_clinic_members($1)", [clinicB])).toMatch(/Sem permissão/);
  });

  it("perfis: só o próprio e os de colegas da mesma clínica", async () => {
    await db.asUser(U.recepA);
    const ids = (await db.q<{ id: string }>("select id from public.profiles")).map((p) => p.id).sort();
    expect(ids).toEqual([U.ownerA, U.adminA, U.recepA, U.profA].sort());
    expect(ids).not.toContain(U.ownerB);
  });

  it("proprietário da A não consegue agir na B", async () => {
    await db.asUser(U.ownerA);
    expect(await db.error("select public.create_invitation($1, 'x@teste.local', 'reception')", [clinicB])).toMatch(/Sem permissão/);
    expect(await db.error("select public.update_clinic_profile($1, 'Invadida', null, null, 'America/Sao_Paulo')", [clinicB])).toMatch(/Sem permissão/);
    const [m] = await db.q<{ id: string }>("select id from public.clinic_members where user_id = $1", [U.recepA]);
    await db.asUser(U.ownerB);
    expect(await db.error("select public.update_member($1, 'professional', 'disabled')", [m.id])).toMatch(/não encontrado/);
  });

  it("usuário sem vínculo não vê nada", async () => {
    await db.asUser(U.outsider);
    expect(await db.q("select 1 from public.clinics")).toHaveLength(0);
    expect(await db.q("select 1 from public.clinic_members")).toHaveLength(0);
    expect(await db.q("select 1 from public.audit_logs")).toHaveLength(0);
  });

  it("visitante anônimo não lê tabelas, só o nome público da clínica", async () => {
    await db.asAnon();
    expect(await db.error("select * from public.clinics")).toMatch(/permission denied/);
    expect(await db.error("select * from public.clinic_members")).toMatch(/permission denied/);
    const pub = await db.q<{ name: string }>("select * from public.get_public_clinic('clinica-a')");
    expect(pub[0]).toEqual({ slug: "clinica-a", name: "Clínica A", status: "active" });
  });
});

describe("escrita somente por funções", () => {
  it("ninguém escreve direto nas tabelas pela API", async () => {
    await db.asUser(U.ownerA);
    expect(await db.error("update public.clinics set name = 'X' where id = $1", [clinicA])).toMatch(/permission denied/);
    expect(await db.error("insert into public.clinic_members (clinic_id, user_id, role) values ($1, $2, 'owner')", [clinicA, U.outsider])).toMatch(/permission denied/);
    expect(await db.error("delete from public.audit_logs")).toMatch(/permission denied/);
    expect(await db.error("insert into public.platform_admins (user_id) values ($1)", [U.ownerA])).toMatch(/permission denied/);
  });

  it("auditoria não pode ser alterada nem apagada, nem pelo dono do banco", async () => {
    await db.asSuperuser();
    expect(await db.error("delete from public.audit_logs")).toMatch(/somente inserção/);
    expect(await db.error("update public.audit_logs set action = 'x'")).toMatch(/somente inserção/);
  });

  it("funções internas não são executáveis pela API", async () => {
    await db.asUser(U.ownerA);
    expect(await db.error("select private.audit('clinic', $1, 'fake')", [clinicA])).toMatch(/permission denied/);
  });
});

describe("papéis dentro da clínica", () => {
  it("recepção e profissional não convidam nem editam a clínica", async () => {
    for (const u of [U.recepA, U.profA]) {
      await db.asUser(u);
      expect(await db.error("select public.create_invitation($1, 'x@teste.local', 'reception')", [clinicA])).toMatch(/Sem permissão/);
      expect(await db.error("select public.update_clinic_profile($1, 'Nome', null, null, 'America/Sao_Paulo')", [clinicA])).toMatch(/Sem permissão/);
      expect(await db.q("select 1 from public.clinic_invitations")).toHaveLength(0);
      expect(await db.q("select 1 from public.audit_logs")).toHaveLength(0);
    }
  });

  it("administrador não convida proprietário nem altera proprietário/administrador", async () => {
    await db.asUser(U.adminA);
    expect(await db.error("select public.create_invitation($1, 'x@teste.local', 'owner')", [clinicA])).toMatch(/Somente o proprietário/);
    const [owner] = await db.q<{ id: string }>("select id from public.clinic_members where user_id = $1", [U.ownerA]);
    expect(await db.error("select public.update_member($1, 'reception', 'active')", [owner.id])).toMatch(/Somente o proprietário/);
    const [recep] = await db.q<{ id: string }>("select id from public.clinic_members where user_id = $1", [U.recepA]);
    expect(await db.error("select public.update_member($1, 'owner', 'active')", [recep.id])).toMatch(/Somente o proprietário/);
    expect(await db.error("select public.update_member($1, 'professional', 'active')", [recep.id])).toBeNull();
  });

  it("ninguém altera o próprio acesso e a clínica sempre mantém um proprietário", async () => {
    await db.asUser(U.ownerA);
    const [self] = await db.q<{ id: string }>("select id from public.clinic_members where user_id = $1", [U.ownerA]);
    expect(await db.error("select public.update_member($1, 'admin', 'active')", [self.id])).toMatch(/próprio acesso/);
    await db.asSuperuser();
    expect(await db.error("update public.clinic_members set status = 'disabled' where id = $1", [self.id])).toMatch(/pelo menos um proprietário/);
  });

  it("membro desativado perde o acesso imediatamente", async () => {
    await db.asUser(U.ownerA);
    const [recep] = await db.q<{ id: string }>("select id from public.clinic_members where user_id = $1", [U.recepA]);
    await db.q("select public.update_member($1, 'reception', 'disabled')", [recep.id]);
    await db.asUser(U.recepA);
    expect(await db.q("select 1 from public.clinics")).toHaveLength(0);
    expect(await db.q("select 1 from public.clinic_members")).toHaveLength(0);
  });
});

describe("convites", () => {
  it("só pode ser aceito pelo e-mail convidado, uma única vez", async () => {
    const token = await invite(clinicA, "novo@teste.local", "reception", U.ownerA);
    await db.asUser(U.outsider);
    expect(await db.error("select public.accept_invitation($1)", [token])).toMatch(/outro e-mail/);
    const novo = await db.createUser("novo@teste.local");
    await accept(token, novo);
    expect(await db.error("select public.accept_invitation($1)", [token])).toMatch(/não está mais válido/);
  });

  it("token é guardado só como hash e convite expirado é recusado", async () => {
    const token = await invite(clinicA, "exp@teste.local", "reception", U.ownerA);
    await db.asSuperuser();
    expect(await db.q("select 1 from public.clinic_invitations where token_hash = $1", [token])).toHaveLength(0);
    await db.q("update public.clinic_invitations set expires_at = now() - interval '1 minute' where email = 'exp@teste.local'");
    const u = await db.createUser("exp@teste.local");
    await db.asUser(u);
    expect(await db.error("select public.accept_invitation($1)", [token])).toMatch(/não está mais válido/);
    await db.asAnon();
    const [info] = await db.q<{ state: string }>("select state from public.get_invitation($1)", [token]);
    expect(info.state).toBe("expired");
  });

  it("convite cancelado não pode ser usado", async () => {
    const token = await invite(clinicA, "rev@teste.local", "reception", U.ownerA);
    await db.asUser(U.ownerA);
    const [inv] = await db.q<{ id: string }>("select id from public.clinic_invitations where email = 'rev@teste.local'");
    await db.q("select public.revoke_invitation($1)", [inv.id]);
    const u = await db.createUser("rev@teste.local");
    await db.asUser(u);
    expect(await db.error("select public.accept_invitation($1)", [token])).toMatch(/não está mais válido/);
  });
});

describe("superadministrador", () => {
  it("vê o cadastro e contagens, mas não dados pessoais das clínicas", async () => {
    await db.asUser(U.super);
    const list = await db.q<{ slug: string; active_members: string }>("select slug, active_members from public.admin_list_clinics() where slug in ('clinica-a', 'clinica-b') order by slug");
    expect(list.map((c) => [c.slug, Number(c.active_members)])).toEqual([["clinica-a", 4], ["clinica-b", 2]]);
    expect(await db.q("select 1 from public.clinic_members")).toHaveLength(0);
    expect(await db.q("select 1 from public.clinic_invitations")).toHaveLength(0);
    expect(await db.q("select id from public.profiles")).toEqual([{ id: U.super }]);
    expect(await db.error("select * from public.list_clinic_members($1)", [clinicA])).toMatch(/Sem permissão/);
    expect(await db.q("select 1 from public.audit_logs where scope = 'clinic'")).toHaveLength(0);
  });

  it("só o superadmin cadastra, edita e suspende clínicas", async () => {
    await db.asUser(U.ownerA);
    expect(await db.error("select * from public.create_clinic('X', 'clinica-x', 'x@teste.local')")).toMatch(/superadministrador/);
    expect(await db.error("select public.set_clinic_status($1, 'suspended', 'teste')", [clinicB])).toMatch(/superadministrador/);
    expect(await db.error("select * from public.admin_list_clinics()")).toMatch(/superadministrador/);
  });

  it("valida endereço e não permite endereço repetido ou reservado", async () => {
    await db.asUser(U.super);
    expect(await db.error("select * from public.create_clinic('X', 'clinica-a', 'x@teste.local')")).toMatch(/já está em uso/);
    expect(await db.error("select * from public.create_clinic('X', 'admin', 'x@teste.local')")).toMatch(/inválido ou reservado/);
    expect(await db.error("select * from public.create_clinic('X', 'Com Espaço', 'x@teste.local')")).toMatch(/inválido ou reservado/);
  });

  it("suspender bloqueia a equipe imediatamente e reativar devolve o acesso", async () => {
    await db.asUser(U.super);
    expect(await db.error("select public.set_clinic_status($1, 'suspended', '')", [clinicA])).toMatch(/motivo/);
    await db.q("select public.set_clinic_status($1, 'suspended', 'Inadimplência')", [clinicA]);
    await db.asUser(U.ownerA);
    expect(await db.q("select 1 from public.clinics")).toHaveLength(0);
    expect(await db.error("select public.create_invitation($1, 'x@teste.local', 'reception')", [clinicA])).toMatch(/Sem permissão/);
    await db.asUser(U.super);
    await db.q("select public.set_clinic_status($1, 'active')", [clinicA]);
    await db.asUser(U.ownerA);
    expect(await db.q("select 1 from public.clinics")).toHaveLength(1);
  });

  it("operações ficam registradas na auditoria", async () => {
    await db.asUser(U.ownerA);
    const actions = (await db.q<{ action: string }>("select action from public.audit_logs order by id")).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(["clinic.created", "invitation.created", "invitation.accepted"]));
    await db.asUser(U.super);
    const platform = (
      await db.q<{ action: string }>("select action from public.audit_logs where clinic_id = any($1)", [[clinicA, clinicB]])
    ).map((a) => a.action);
    expect(platform.every((a) => ["clinic.created", "invitation.created"].includes(a))).toBe(true);
  });
});

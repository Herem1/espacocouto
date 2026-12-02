import { Client } from "pg";
import { randomUUID } from "node:crypto";

/**
 * Testes de banco: cada teste roda numa transação que é desfeita no final
 * (nenhum dado de teste fica no banco). As consultas "como usuário" trocam
 * para o papel `authenticated` com o JWT simulado, exatamente como o
 * PostgREST faz, para que as políticas RLS sejam avaliadas de verdade.
 *
 * Use SOMENTE contra um banco local/de testes (TEST_DATABASE_URL).
 */
export const DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export class Db {
  constructor(public client: Client) {}

  static async connect() {
    const client = new Client({ connectionString: DATABASE_URL });
    await client.connect();
    return new Db(client);
  }

  async begin() {
    await this.client.query("begin");
  }
  async rollback() {
    await this.client.query("rollback");
  }

  /** Cria um usuário no auth.users (dentro da transação). */
  async createUser(email: string, fullName = "Pessoa Teste"): Promise<string> {
    const id = randomUUID();
    await this.asSuperuser();
    await this.client.query(
      `insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
       values ($1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', $2, extensions.crypt('senha-teste-123', extensions.gen_salt('bf')), now(), $3::jsonb, now(), now())`,
      [id, email, JSON.stringify({ full_name: fullName })],
    );
    return id;
  }

  async makePlatformAdmin(userId: string) {
    await this.asSuperuser();
    await this.client.query("insert into public.platform_admins (user_id) values ($1)", [userId]);
  }

  async asSuperuser() {
    await this.client.query("reset role");
    await this.client.query("select set_config('request.jwt.claims', '', true)");
  }

  async asUser(userId: string) {
    await this.client.query("reset role");
    await this.client.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: userId, role: "authenticated" }),
    ]);
    await this.client.query("set local role authenticated");
  }

  async asAnon() {
    await this.client.query("reset role");
    await this.client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "anon" })]);
    await this.client.query("set local role anon");
  }

  async q<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const res = await this.client.query(sql, params);
    return res.rows as T[];
  }

  /** Executa e devolve a mensagem de erro (ou null se passou). Usa savepoint para não abortar a transação. */
  async error(sql: string, params: unknown[] = []): Promise<string | null> {
    await this.client.query("savepoint s");
    try {
      await this.client.query(sql, params);
      await this.client.query("release savepoint s");
      return null;
    } catch (e) {
      await this.client.query("rollback to savepoint s");
      return (e as Error).message;
    }
  }
}

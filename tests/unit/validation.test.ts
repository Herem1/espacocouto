import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { RESERVED_SLUGS, isValidSlug } from "@/lib/tenant/reserved";
import { phoneSchema, slugSchema, emailSchema } from "@/lib/validation";
import { safeNextPath } from "@/lib/request-origin";
import { userMessage, GENERIC_ERROR } from "@/lib/errors";

describe("slugs", () => {
  it("aceita endereços válidos e recusa inválidos", () => {
    expect(isValidSlug("clinica-a")).toBe(true);
    expect(isValidSlug("abc")).toBe(true);
    expect(isValidSlug("ab")).toBe(false);
    expect(isValidSlug("Clinica")).toBe(false);
    expect(isValidSlug("clínica")).toBe(false);
    expect(isValidSlug("a".repeat(41))).toBe(false);
    expect(slugSchema.safeParse("  Minha-Clinica ").data).toBe("minha-clinica");
  });

  it("lista de reservados é igual à do banco", () => {
    const dir = path.resolve(__dirname, "../../supabase/migrations");
    const sql = readdirSync(dir).map((f) => readFileSync(path.join(dir, f), "utf8")).join("\n");
    const block = sql.match(/reserved_slugs\(\)[\s\S]*?array\[([\s\S]*?)\]::text\[\]/);
    expect(block).not.toBeNull();
    const fromSql = [...block![1].matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
    expect(fromSql).toEqual([...RESERVED_SLUGS].sort());
  });
});

describe("validações", () => {
  it("normaliza telefone", () => {
    expect(phoneSchema.parse("(11) 99999-8888")).toBe("11999998888");
    expect(phoneSchema.parse("+55 11 99999-8888")).toBe("+5511999998888");
    expect(phoneSchema.safeParse("1234").success).toBe(false);
  });

  it("normaliza e-mail", () => {
    expect(emailSchema.parse("  Fulano@Exemplo.COM ")).toBe("fulano@exemplo.com");
    expect(emailSchema.safeParse("sem-arroba").success).toBe(false);
  });

  it("bloqueia redirecionamento aberto", () => {
    expect(safeNextPath("/painel")).toBe("/painel");
    expect(safeNextPath("//evil.com")).toBe("/");
    expect(safeNextPath("https://evil.com")).toBe("/");
    expect(safeNextPath("/\\evil.com")).toBe("/");
    expect(safeNextPath(null, "/x")).toBe("/x");
  });

  it("só mostra mensagens de erro pensadas para o usuário", () => {
    expect(userMessage({ code: "42501", message: "Sem permissão para convidar membros." })).toBe("Sem permissão para convidar membros.");
    expect(userMessage({ code: "42501", message: "permission denied for table clinics" })).toBe(GENERIC_ERROR);
    expect(userMessage({ code: "23514", message: "new row violates check constraint" })).toBe(GENERIC_ERROR);
    expect(userMessage(null)).toBe(GENERIC_ERROR);
  });
});

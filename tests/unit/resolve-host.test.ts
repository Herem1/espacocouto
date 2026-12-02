import { describe, expect, it } from "vitest";
import { internalPathFor, isInternalPath, isSharedPath, resolveHost } from "@/lib/tenant/resolve-host";

const ROOT = "seudominio.com.br";

describe("resolveHost", () => {
  it("identifica o domínio raiz e www", () => {
    expect(resolveHost("seudominio.com.br", ROOT)).toEqual({ kind: "root" });
    expect(resolveHost("www.seudominio.com.br", ROOT)).toEqual({ kind: "root" });
    expect(resolveHost("SEUDOMINIO.COM.BR.", ROOT)).toEqual({ kind: "root" });
  });

  it("identifica a área do superadmin", () => {
    expect(resolveHost("admin.seudominio.com.br", ROOT)).toEqual({ kind: "admin" });
  });

  it("identifica a clínica pelo subdomínio", () => {
    expect(resolveHost("clinica-a.seudominio.com.br", ROOT)).toEqual({ kind: "clinic", slug: "clinica-a" });
    expect(resolveHost("Clinica-B.seudominio.com.br:443", ROOT)).toEqual({ kind: "clinic", slug: "clinica-b" });
  });

  it("recusa subdomínios reservados, inválidos ou aninhados", () => {
    expect(resolveHost("api.seudominio.com.br", ROOT)).toEqual({ kind: "unknown" });
    expect(resolveHost("painel.seudominio.com.br", ROOT)).toEqual({ kind: "unknown" });
    expect(resolveHost("a.seudominio.com.br", ROOT)).toEqual({ kind: "unknown" });
    expect(resolveHost("-abc.seudominio.com.br", ROOT)).toEqual({ kind: "unknown" });
    expect(resolveHost("a--b.seudominio.com.br", ROOT)).toEqual({ kind: "unknown" });
    expect(resolveHost("x.clinica-a.seudominio.com.br", ROOT)).toEqual({ kind: "unknown" });
  });

  it("não confunde domínios parecidos", () => {
    expect(resolveHost("clinica-a.outrodominio.com.br", ROOT)).toEqual({ kind: "unknown" });
    expect(resolveHost("clinica-aseudominio.com.br", ROOT)).toEqual({ kind: "unknown" });
    expect(resolveHost("meu-app.vercel.app", ROOT)).toEqual({ kind: "unknown" });
    expect(resolveHost(null, ROOT)).toEqual({ kind: "unknown" });
  });

  it("funciona em desenvolvimento com *.localhost e porta", () => {
    expect(resolveHost("localhost:3000", "localhost:3000")).toEqual({ kind: "root" });
    expect(resolveHost("admin.localhost:3000", "localhost:3000")).toEqual({ kind: "admin" });
    expect(resolveHost("clinica-a.localhost:3000", "localhost:3000")).toEqual({ kind: "clinic", slug: "clinica-a" });
  });
});

describe("reescrita de caminhos", () => {
  it("mapeia cada área para a rota interna", () => {
    expect(internalPathFor({ kind: "clinic", slug: "clinica-a" }, "/")).toBe("/clinica/clinica-a");
    expect(internalPathFor({ kind: "clinic", slug: "clinica-a" }, "/painel/equipe")).toBe("/clinica/clinica-a/painel/equipe");
    expect(internalPathFor({ kind: "admin" }, "/")).toBe("/superadmin");
    expect(internalPathFor({ kind: "admin" }, "/clinicas/nova")).toBe("/superadmin/clinicas/nova");
    expect(internalPathFor({ kind: "root" }, "/")).toBeNull();
  });

  it("não reescreve caminhos compartilhados", () => {
    expect(isSharedPath("/auth/callback")).toBe(true);
    expect(isSharedPath("/privacidade")).toBe(true);
    expect(internalPathFor({ kind: "clinic", slug: "clinica-a" }, "/auth/callback")).toBeNull();
  });

  it("bloqueia acesso direto às rotas internas", () => {
    expect(isInternalPath("/clinica/outra/painel")).toBe(true);
    expect(isInternalPath("/superadmin")).toBe(true);
    expect(isInternalPath("/clinicas")).toBe(false);
    expect(isInternalPath("/painel")).toBe(false);
  });
});

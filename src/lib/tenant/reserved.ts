/**
 * Subdomínios que nunca podem ser usados por uma clínica.
 * Mantenha em sincronia com private.reserved_slugs() na migração SQL
 * (há um teste unitário que compara as duas listas).
 */
export const RESERVED_SLUGS = [
  "www", "admin", "app", "api", "painel", "suporte", "ajuda", "help", "status", "blog",
  "mail", "email", "smtp", "ftp", "static", "assets", "cdn", "auth", "login", "entrar",
  "cadastro", "conta", "sistema", "plataforma", "superadmin", "root", "dev", "staging",
  "teste", "test", "demo", "docs", "clinica", "clinicas",
] as const;

const SLUG_RE = /^[a-z0-9]([a-z0-9-]{1,38})[a-z0-9]$/;

export function isValidSlug(slug: string): boolean {
  return (
    SLUG_RE.test(slug) &&
    !slug.includes("--") &&
    !(RESERVED_SLUGS as readonly string[]).includes(slug)
  );
}

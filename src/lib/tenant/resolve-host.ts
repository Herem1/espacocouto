import { isValidSlug } from "./reserved";

export type HostArea =
  | { kind: "root" }
  | { kind: "admin" }
  | { kind: "clinic"; slug: string }
  | { kind: "unknown" };

function hostname(value: string): string {
  return value.trim().toLowerCase().split(":")[0].replace(/\.$/, "");
}

/**
 * Decide a qual área pertence uma requisição a partir do host.
 *
 *   seudominio.com.br / www.seudominio.com.br -> root
 *   admin.seudominio.com.br                   -> admin (superadmin)
 *   clinica-a.seudominio.com.br               -> clinic "clinica-a"
 *   qualquer outro host (ex.: *.vercel.app)   -> unknown
 *
 * `rootDomain` pode conter porta (ex.: "localhost:3000"); a porta é ignorada.
 */
export function resolveHost(host: string | null | undefined, rootDomain: string): HostArea {
  if (!host) return { kind: "unknown" };
  const h = hostname(host);
  const root = hostname(rootDomain);
  if (!root) return { kind: "unknown" };

  if (h === root || h === `www.${root}`) return { kind: "root" };
  if (!h.endsWith(`.${root}`)) return { kind: "unknown" };

  const sub = h.slice(0, -(root.length + 1));
  if (sub.includes(".")) return { kind: "unknown" };
  if (sub === "admin") return { kind: "admin" };
  if (isValidSlug(sub)) return { kind: "clinic", slug: sub };
  return { kind: "unknown" };
}

/** Caminhos internos que nunca podem ser acessados diretamente pela URL. */
export function isInternalPath(pathname: string): boolean {
  return /^\/(clinica|superadmin)(\/|$)/.test(pathname);
}

/** Caminhos atendidos iguais em qualquer host (não são reescritos): callbacks de auth, API e páginas legais. */
export function isSharedPath(pathname: string): boolean {
  return /^\/(auth|api|privacidade)(\/|$)/.test(pathname);
}

/** Calcula o caminho interno para o qual a requisição deve ser reescrita. */
export function internalPathFor(area: HostArea, pathname: string): string | null {
  if (isSharedPath(pathname)) return null;
  const rest = pathname === "/" ? "" : pathname;
  if (area.kind === "admin") return `/superadmin${rest}`;
  if (area.kind === "clinic") return `/clinica/${area.slug}${rest}`;
  return null;
}

import "server-only";
import { headers } from "next/headers";

/** Origem (protocolo + host) da requisição atual, ex.: https://clinica-a.seudominio.com.br */
export async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto") ?? (/^(localhost|127\.0\.0\.1|[^.]+\.localhost)(:|$)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

/** Só aceita caminhos relativos do próprio site (evita redirecionamento aberto). */
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}

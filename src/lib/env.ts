/**
 * Variáveis públicas (podem ir para o navegador). Nada secreto aqui.
 */
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  /** Domínio raiz da plataforma, ex.: "seudominio.com.br" ou "localhost:3000". */
  rootDomain: process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000",
};

export function assertSupabaseEnv() {
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new Error(
      "Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY (veja .env.example).",
    );
  }
}

function protocolFor(rootDomain: string) {
  return /^(localhost|127\.0\.0\.1)(:|$)/.test(rootDomain) ? "http" : "https";
}

/** URL absoluta de uma página da clínica, ex.: https://clinica-a.seudominio.com.br/convite/abc */
export function clinicUrl(slug: string, path = "/"): string {
  return `${protocolFor(env.rootDomain)}://${slug}.${env.rootDomain}${path}`;
}

/** URL absoluta da área do superadmin. */
export function adminUrl(path = "/"): string {
  return `${protocolFor(env.rootDomain)}://admin.${env.rootDomain}${path}`;
}

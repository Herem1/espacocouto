import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/request-origin";

/**
 * Retorno dos links enviados pelo Supabase Auth (confirmação de e-mail,
 * recuperação de senha). Atende qualquer host: a sessão fica no cookie
 * do subdomínio em que o link foi aberto.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNextPath(url.searchParams.get("next"), "/");
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }

  const target = url.clone();
  target.search = "";
  target.pathname = ok ? next : "/entrar";
  if (!ok) target.searchParams.set("erro", "link");
  return NextResponse.redirect(target);
}

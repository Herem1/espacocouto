import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  internalPathFor,
  isInternalPath,
  resolveHost,
  type HostArea,
} from "@/lib/tenant/resolve-host";
import { isValidSlug } from "@/lib/tenant/reserved";

/**
 * Proxy (antigo "middleware" — renomeado no Next.js 16).
 *
 * 1. Bloqueia acesso direto às rotas internas (/clinica/..., /superadmin/...).
 * 2. Descobre a área pelo host (raiz, admin, clínica) e reescreve a URL.
 * 3. Renova a sessão do Supabase Auth (cookies httpOnly).
 *
 * Não consulta o banco para validar a clínica: quem faz isso é o layout
 * /clinica/[slug], que responde 404 ou "clínica suspensa".
 */

const PREVIEW_COOKIE = "preview_area";

function previewArea(request: NextRequest): { area: HostArea; setCookie?: string } | null {
  if (process.env.ALLOW_PREVIEW_TENANT !== "true") return null;
  const param = request.nextUrl.searchParams.get("clinica");
  const value = (param ?? request.cookies.get(PREVIEW_COOKIE)?.value ?? "").toLowerCase();
  if (!value) return null;
  const area: HostArea | null =
    value === "admin" ? { kind: "admin" } : isValidSlug(value) ? { kind: "clinic", slug: value } : null;
  if (!area) return null;
  return { area, setCookie: param ? value : undefined };
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isInternalPath(pathname)) {
    return new NextResponse("Não encontrado", { status: 404 });
  }

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
  let area = resolveHost(request.headers.get("host"), rootDomain);
  let previewCookie: string | undefined;
  if (area.kind === "unknown") {
    const preview = previewArea(request);
    if (preview) {
      area = preview.area;
      previewCookie = preview.setCookie;
    } else {
      area = { kind: "root" };
    }
  }

  const internal = internalPathFor(area, pathname);
  const makeResponse = () => {
    if (internal) {
      const url = request.nextUrl.clone();
      url.pathname = internal;
      return NextResponse.rewrite(url, { request });
    }
    return NextResponse.next({ request });
  };

  let response = makeResponse();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (supabaseUrl && supabaseKey) {
    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = makeResponse();
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    });
    // Valida o token e renova a sessão quando necessário. Não remova.
    await supabase.auth.getClaims();
  }

  if (previewCookie) {
    response.cookies.set(PREVIEW_COOKIE, previewCookie, { httpOnly: true, sameSite: "lax", path: "/" });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};

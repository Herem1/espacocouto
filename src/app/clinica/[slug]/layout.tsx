import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicClinic } from "@/lib/auth/session";

export async function generateMetadata({ params }: LayoutProps<"/clinica/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const clinic = await getPublicClinic(slug);
  return clinic ? { title: { default: clinic.name, template: `%s · ${clinic.name}` } } : {};
}

/**
 * Layout de toda área de uma clínica (página pública, login, painel).
 * Resolve a clínica pelo slug vindo do subdomínio: 404 se não existe,
 * aviso se está suspensa (nada mais é exibido nesse caso).
 */
export default async function ClinicLayout({ children, params }: LayoutProps<"/clinica/[slug]">) {
  const { slug } = await params;
  const clinic = await getPublicClinic(slug);
  if (!clinic) notFound();

  if (clinic.status === "suspended") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <h1 className="text-2xl font-semibold text-neutral-900">{clinic.name}</h1>
        <p className="mt-3 max-w-md text-sm text-neutral-600">
          O acesso a esta clínica está temporariamente indisponível. Entre em contato diretamente com a clínica.
        </p>
      </main>
    );
  }
  return children;
}

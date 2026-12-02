import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicClinic } from "@/lib/auth/session";

/**
 * Página pública da clínica. Na Etapa 3 ela recebe catálogo e agendamento;
 * por enquanto mostra a identificação da clínica e o acesso da equipe.
 */
export default async function ClinicPublicPage({ params }: PageProps<"/clinica/[slug]">) {
  const { slug } = await params;
  const clinic = await getPublicClinic(slug);
  if (!clinic) notFound();
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-16 text-center">
      <h1 className="text-3xl font-semibold tracking-tight text-neutral-900">{clinic.name}</h1>
      <p className="mt-3 text-sm text-neutral-600">O agendamento online desta clínica estará disponível em breve.</p>
      <p className="mt-10 text-sm">
        <Link href="/entrar" className="text-neutral-500 underline underline-offset-4 hover:text-neutral-900">
          Acesso da equipe
        </Link>
      </p>
    </main>
  );
}

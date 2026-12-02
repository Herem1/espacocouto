import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Alert } from "@/components/ui";
import { signInToClinic } from "@/features/auth/actions";
import { getClinicContext, getPublicClinic } from "@/lib/auth/session";
import { AuthShell } from "../auth-shell";

export const metadata = { title: "Entrar" };

export default async function ClinicLoginPage({ params, searchParams }: PageProps<"/clinica/[slug]/entrar">) {
  const { slug } = await params;
  const { erro } = await searchParams;
  const ctx = await getClinicContext(slug);
  if (ctx?.memberStatus === "active" && ctx.clinicStatus === "active") redirect("/painel");
  const clinic = await getPublicClinic(slug);
  if (!clinic) notFound();

  return (
    <AuthShell clinicName={clinic.name} title="Acesso da equipe" subtitle="Entre com seu e-mail e senha.">
      <div className="space-y-4">
        {erro === "link" ? <Alert tone="error">O link expirou ou já foi usado. Solicite um novo.</Alert> : null}
        <ActionForm
          action={signInToClinic.bind(null, slug)}
          submitLabel="Entrar"
          pendingText="Entrando…"
          fields={[
            { name: "email", label: "E-mail", type: "email", autoComplete: "email", required: true },
            { name: "password", label: "Senha", type: "password", autoComplete: "current-password", required: true },
          ]}
        />
        <p className="text-center text-sm">
          <Link href="/esqueci-senha" className="text-neutral-500 underline underline-offset-4 hover:text-neutral-900">
            Esqueci minha senha
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

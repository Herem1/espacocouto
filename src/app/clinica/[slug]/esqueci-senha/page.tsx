import { notFound } from "next/navigation";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { requestPasswordReset } from "@/features/auth/actions";
import { getPublicClinic } from "@/lib/auth/session";
import { AuthShell } from "../auth-shell";

export const metadata = { title: "Recuperar senha" };

export default async function ForgotPasswordPage({ params }: PageProps<"/clinica/[slug]/esqueci-senha">) {
  const { slug } = await params;
  const clinic = await getPublicClinic(slug);
  if (!clinic) notFound();
  return (
    <AuthShell clinicName={clinic.name} title="Recuperar senha" subtitle="Enviaremos um link para você criar uma nova senha.">
      <div className="space-y-4">
        <ActionForm
          action={requestPasswordReset}
          submitLabel="Enviar link"
          pendingText="Enviando…"
          fields={[{ name: "email", label: "E-mail", type: "email", autoComplete: "email", required: true }]}
        />
        <p className="text-center text-sm">
          <Link href="/entrar" className="text-neutral-500 underline underline-offset-4 hover:text-neutral-900">Voltar ao login</Link>
        </p>
      </div>
    </AuthShell>
  );
}

import { notFound } from "next/navigation";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Alert } from "@/components/ui";
import { updatePassword } from "@/features/auth/actions";
import { getCurrentUser, getPublicClinic } from "@/lib/auth/session";
import { AuthShell } from "../auth-shell";

export const metadata = { title: "Nova senha" };

export default async function ResetPasswordPage({ params }: PageProps<"/clinica/[slug]/redefinir-senha">) {
  const { slug } = await params;
  const [clinic, user] = await Promise.all([getPublicClinic(slug), getCurrentUser()]);
  if (!clinic) notFound();
  return (
    <AuthShell clinicName={clinic.name} title="Criar nova senha">
      {user ? (
        <div className="space-y-4">
          <ActionForm
            action={updatePassword}
            submitLabel="Salvar nova senha"
            fields={[
              { name: "password", label: "Nova senha", type: "password", autoComplete: "new-password", hint: "Mínimo de 8 caracteres.", required: true },
              { name: "confirm", label: "Repita a nova senha", type: "password", autoComplete: "new-password", required: true },
            ]}
          />
          <p className="text-center text-sm">
            <Link href="/painel" className="text-neutral-500 underline underline-offset-4 hover:text-neutral-900">Ir para o painel</Link>
          </p>
        </div>
      ) : (
        <Alert tone="error">
          O link de recuperação expirou ou já foi usado. <Link href="/esqueci-senha" className="underline">Solicite um novo</Link>.
        </Alert>
      )}
    </AuthShell>
  );
}

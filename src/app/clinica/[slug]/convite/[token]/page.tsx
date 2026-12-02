import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Alert, Button } from "@/components/ui";
import {
  acceptInvitation,
  signInFromInvitation,
  signOut,
  signUpFromInvitation,
} from "@/features/auth/actions";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, getPublicClinic } from "@/lib/auth/session";
import { ROLE_LABEL } from "@/lib/auth/permissions";
import { AuthShell } from "../../auth-shell";

export const metadata = { title: "Convite", referrer: "no-referrer" };

const STATE_MESSAGE: Record<string, string> = {
  accepted: "Este convite já foi usado. Se a conta já foi criada, entre pelo login da clínica.",
  revoked: "Este convite foi cancelado. Peça um novo convite para a clínica.",
  expired: "Este convite expirou. Peça um novo convite para a clínica.",
  clinic_suspended: "O acesso a esta clínica está temporariamente indisponível.",
};

export default async function InvitationPage({ params }: PageProps<"/clinica/[slug]/convite/[token]">) {
  const { slug, token } = await params;
  const clinic = await getPublicClinic(slug);
  if (!clinic) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_invitation", { p_token: token });
  const inv = data?.[0];

  if (!inv || inv.clinic_slug !== slug) {
    return (
      <AuthShell clinicName={clinic.name} title="Convite inválido">
        <Alert tone="error">Não encontramos este convite. Confira se o link foi copiado inteiro.</Alert>
      </AuthShell>
    );
  }

  if (inv.state !== "pending") {
    return (
      <AuthShell clinicName={clinic.name} title="Convite indisponível">
        <Alert tone="warning">{STATE_MESSAGE[inv.state] ?? "Convite indisponível."}</Alert>
      </AuthShell>
    );
  }

  const user = await getCurrentUser();
  const subtitle = `Você foi convidado como ${ROLE_LABEL[inv.role]} para o e-mail ${inv.email}.`;

  if (user) {
    if (user.email?.toLowerCase() === inv.email) {
      return (
        <AuthShell clinicName={clinic.name} title="Aceitar convite" subtitle={subtitle}>
          <ActionForm action={acceptInvitation.bind(null, token)} submitLabel="Aceitar e entrar" pendingText="Entrando…" fields={[]} />
        </AuthShell>
      );
    }
    return (
      <AuthShell clinicName={clinic.name} title="Aceitar convite" subtitle={subtitle}>
        <div className="space-y-4">
          <Alert tone="warning">
            Você está conectado como {user.email}. Saia e abra este link de novo para aceitar com {inv.email}.
          </Alert>
          <form action={signOut}>
            <Button type="submit" variant="secondary">Sair</Button>
          </form>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell clinicName={clinic.name} title="Criar seu acesso" subtitle={subtitle}>
      <div className="space-y-8">
        <ActionForm
          action={signUpFromInvitation.bind(null, token)}
          submitLabel="Criar conta e entrar"
          pendingText="Criando…"
          fields={[
            { name: "email_display", label: "E-mail", type: "email", defaultValue: inv.email, readOnly: true },
            { name: "full_name", label: "Seu nome completo", autoComplete: "name", required: true },
            { name: "password", label: "Crie uma senha", type: "password", autoComplete: "new-password", hint: "Mínimo de 8 caracteres.", required: true },
            { name: "confirm", label: "Repita a senha", type: "password", autoComplete: "new-password", required: true },
          ]}
        />
        <div className="border-t border-neutral-200 pt-6">
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Já tenho conta com este e-mail</h2>
          <ActionForm
            action={signInFromInvitation.bind(null, token)}
            submitLabel="Entrar e aceitar"
            pendingText="Entrando…"
            variant="secondary"
            fields={[{ name: "password", label: "Senha", type: "password", autoComplete: "current-password", required: true }]}
          />
        </div>
      </div>
    </AuthShell>
  );
}

import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, requireClinicMember } from "@/lib/auth/session";
import { ActionForm } from "@/components/action-form";
import { Card, PageHeader } from "@/components/ui";
import { updateMyProfile, updatePassword } from "@/features/auth/actions";

export const metadata = { title: "Minha conta" };

export default async function AccountPage({ params }: PageProps<"/clinica/[slug]/painel/conta">) {
  const { slug } = await params;
  await requireClinicMember(slug);
  const user = (await getCurrentUser())!;
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle();

  return (
    <>
      <PageHeader title="Minha conta" description={user.email} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-base font-semibold text-neutral-900">Dados pessoais</h2>
          <ActionForm
            action={updateMyProfile}
            submitLabel="Salvar"
            fields={[
              { name: "full_name", label: "Nome completo", defaultValue: profile?.full_name ?? "", required: true },
              { name: "phone", label: "Telefone", type: "tel", defaultValue: profile?.phone ?? "" },
            ]}
          />
        </Card>
        <Card>
          <h2 className="mb-4 text-base font-semibold text-neutral-900">Alterar senha</h2>
          <ActionForm
            action={updatePassword}
            submitLabel="Alterar senha"
            resetOnSuccess
            fields={[
              { name: "password", label: "Nova senha", type: "password", autoComplete: "new-password", hint: "Mínimo de 8 caracteres.", required: true },
              { name: "confirm", label: "Repita a nova senha", type: "password", autoComplete: "new-password", required: true },
            ]}
          />
        </Card>
      </div>
    </>
  );
}

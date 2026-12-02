import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "@/components/action-form";
import { Badge, Card, PageHeader } from "@/components/ui";
import { adminCreateOwnerInvitation, adminUpdateClinic, setClinicStatus } from "@/features/clinics/actions";
import { clinicUrl } from "@/lib/env";

export const metadata = { title: "Clínica · Superadmin" };

export default async function ClinicDetailPage({ params }: PageProps<"/superadmin/clinicas/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_list_clinics");
  const clinic = data?.find((c) => c.id === id);
  if (!clinic) notFound();
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "seudominio.com.br";

  return (
    <>
      <PageHeader
        title={clinic.name}
        description={clinicUrl(clinic.slug)}
        actions={<Link href="/" className="text-sm text-neutral-600 hover:underline">Voltar</Link>}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-base font-semibold text-neutral-900">Cadastro</h2>
          <ActionForm
            action={adminUpdateClinic}
            submitLabel="Salvar alterações"
            fields={[
              { name: "clinic_id", label: "", type: "hidden", defaultValue: clinic.id },
              { name: "name", label: "Nome da clínica", defaultValue: clinic.name, required: true },
              { name: "slug", label: "Endereço", defaultValue: clinic.slug, suffix: `.${root}`, hint: "Mudar o endereço invalida os links antigos da clínica.", required: true },
              { name: "contact_email", label: "E-mail de contato", type: "email", defaultValue: clinic.contact_email ?? "" },
              { name: "contact_phone", label: "Telefone", type: "tel", defaultValue: clinic.contact_phone ?? "" },
            ]}
          />
        </Card>

        <div className="space-y-6">
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-neutral-900">Situação</h2>
              {clinic.status === "active" ? <Badge tone="green">Ativa</Badge> : <Badge tone="red">Suspensa</Badge>}
            </div>
            <dl className="mb-4 grid grid-cols-2 gap-3 text-sm">
              <dt className="text-neutral-500">Membros ativos</dt>
              <dd className="tabular-nums">{clinic.active_members}</dd>
              <dt className="text-neutral-500">Convites pendentes</dt>
              <dd className="tabular-nums">{clinic.pending_invitations}</dd>
              {clinic.status === "suspended" ? (
                <>
                  <dt className="text-neutral-500">Motivo</dt>
                  <dd>{clinic.suspended_reason}</dd>
                </>
              ) : null}
            </dl>
            {clinic.status === "active" ? (
              <ActionForm
                action={setClinicStatus}
                submitLabel="Suspender clínica"
                variant="danger"
                fields={[
                  { name: "clinic_id", label: "", type: "hidden", defaultValue: clinic.id },
                  { name: "status", label: "", type: "hidden", defaultValue: "suspended" },
                  { name: "reason", label: "Motivo da suspensão", type: "textarea", required: true, hint: "A equipe da clínica perde o acesso imediatamente." },
                ]}
              />
            ) : (
              <ActionForm
                action={setClinicStatus}
                submitLabel="Reativar clínica"
                fields={[
                  { name: "clinic_id", label: "", type: "hidden", defaultValue: clinic.id },
                  { name: "status", label: "", type: "hidden", defaultValue: "active" },
                ]}
              />
            )}
          </Card>

          <Card>
            <h2 className="mb-1 text-base font-semibold text-neutral-900">Novo convite de proprietário</h2>
            <p className="mb-4 text-sm text-neutral-500">Use se o link anterior foi perdido ou expirou (validade de 7 dias).</p>
            <ActionForm
              action={adminCreateOwnerInvitation}
              submitLabel="Gerar convite"
              resetOnSuccess
              fields={[
                { name: "clinic_id", label: "", type: "hidden", defaultValue: clinic.id },
                { name: "slug", label: "", type: "hidden", defaultValue: clinic.slug },
                { name: "email", label: "E-mail do proprietário", type: "email", required: true },
              ]}
            />
          </Card>
        </div>
      </div>
    </>
  );
}

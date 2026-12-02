import { createClient } from "@/lib/supabase/server";
import { requireClinicMember } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { ActionForm } from "@/components/action-form";
import { Card, PageHeader } from "@/components/ui";
import { updateClinicProfile } from "@/features/clinics/actions";
import { BRAZIL_TIMEZONES } from "@/lib/validation";
import { clinicUrl } from "@/lib/env";

export const metadata = { title: "Clínica" };

export default async function ClinicSettingsPage({ params }: PageProps<"/clinica/[slug]/painel">) {
  const { slug } = await params;
  const ctx = await requireClinicMember(slug);
  const supabase = await createClient();
  const { data: clinic } = await supabase
    .from("clinics")
    .select("id, name, slug, contact_email, contact_phone, timezone")
    .eq("id", ctx.clinicId)
    .single();
  if (!clinic) throw new Error("Falha ao carregar a clínica.");

  const tzLabel = BRAZIL_TIMEZONES.find((t) => t.value === clinic.timezone)?.label ?? clinic.timezone;

  return (
    <>
      <PageHeader title="Dados da clínica" description={`Endereço público: ${clinicUrl(clinic.slug)}`} />
      <Card className="max-w-xl">
        {can.editClinic(ctx.role) ? (
          <ActionForm
            action={updateClinicProfile}
            submitLabel="Salvar"
            fields={[
              { name: "clinic_id", label: "", type: "hidden", defaultValue: clinic.id },
              { name: "name", label: "Nome da clínica", defaultValue: clinic.name, required: true },
              { name: "contact_email", label: "E-mail de contato", type: "email", defaultValue: clinic.contact_email ?? "" },
              { name: "contact_phone", label: "Telefone", type: "tel", defaultValue: clinic.contact_phone ?? "", placeholder: "(11) 99999-9999" },
              { name: "timezone", label: "Fuso horário", type: "select", defaultValue: clinic.timezone, options: BRAZIL_TIMEZONES },
            ]}
          />
        ) : (
          <dl className="grid gap-4 text-sm sm:grid-cols-[10rem_1fr]">
            <dt className="text-neutral-500">Nome</dt>
            <dd>{clinic.name}</dd>
            <dt className="text-neutral-500">E-mail de contato</dt>
            <dd>{clinic.contact_email ?? "Não informado"}</dd>
            <dt className="text-neutral-500">Telefone</dt>
            <dd>{clinic.contact_phone ?? "Não informado"}</dd>
            <dt className="text-neutral-500">Fuso horário</dt>
            <dd>{tzLabel}</dd>
          </dl>
        )}
      </Card>
      <p className="mt-4 text-xs text-neutral-500">
        Logotipo, cores, endereço e horários de funcionamento entram na Etapa 2 (Configurações).
      </p>
    </>
  );
}

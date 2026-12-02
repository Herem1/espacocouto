import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireClinicMember } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { Alert, PageHeader } from "@/components/ui";
import { AuditTable } from "@/components/audit-table";

export const metadata = { title: "Auditoria" };

export default async function ClinicAuditPage({ params }: PageProps<"/clinica/[slug]/painel/auditoria">) {
  const { slug } = await params;
  const ctx = await requireClinicMember(slug);
  if (!can.viewAudit(ctx.role)) notFound();

  const supabase = await createClient();
  const [{ data: logs, error }, { data: members }, { data: clinic }] = await Promise.all([
    supabase
      .from("audit_logs")
      .select("id, action, created_at, metadata, actor_id, scope")
      .eq("clinic_id", ctx.clinicId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.rpc("list_clinic_members", { p_clinic_id: ctx.clinicId }),
    supabase.from("clinics").select("timezone").eq("id", ctx.clinicId).single(),
  ]);
  const names = new Map((members ?? []).map((m) => [m.user_id, m.full_name ?? m.email]));

  return (
    <>
      <PageHeader title="Auditoria" description="Últimas 200 operações importantes desta clínica." />
      {error ? <Alert tone="error">Não foi possível carregar a auditoria.</Alert> : null}
      <AuditTable
        timezone={clinic?.timezone}
        rows={(logs ?? []).map((l) => ({
          id: l.id,
          action: l.action,
          created_at: l.created_at,
          metadata: l.metadata,
          actor_label:
            l.scope === "platform" ? "Administração da plataforma" : (l.actor_id && names.get(l.actor_id)) || "Usuário removido",
        }))}
      />
    </>
  );
}

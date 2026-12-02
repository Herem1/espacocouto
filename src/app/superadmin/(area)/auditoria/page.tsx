import { createClient } from "@/lib/supabase/server";
import { Alert, PageHeader } from "@/components/ui";
import { AuditTable } from "@/components/audit-table";

export const metadata = { title: "Auditoria · Superadmin" };

export default async function PlatformAuditPage() {
  const supabase = await createClient();
  const [{ data: logs, error }, { data: clinics }] = await Promise.all([
    supabase.from("audit_logs").select("id, action, created_at, metadata, actor_id, clinic_id").eq("scope", "platform").order("created_at", { ascending: false }).limit(200),
    supabase.rpc("admin_list_clinics"),
  ]);
  const names = new Map((clinics ?? []).map((c) => [c.id, c.name]));
  return (
    <>
      <PageHeader title="Auditoria da plataforma" description="Últimas 200 operações do superadministrador." />
      {error ? <Alert tone="error">Não foi possível carregar a auditoria.</Alert> : null}
      <AuditTable
        showClinic
        rows={(logs ?? []).map((l) => ({
          id: l.id,
          action: l.action,
          created_at: l.created_at,
          metadata: l.metadata,
          actor_label: "Superadmin",
          clinic_label: l.clinic_id ? names.get(l.clinic_id) ?? "Clínica removida" : undefined,
        }))}
      />
    </>
  );
}

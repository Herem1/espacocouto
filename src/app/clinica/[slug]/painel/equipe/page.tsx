import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, requireClinicMember } from "@/lib/auth/session";
import {
  assignableRoles,
  can,
  canChangeMember,
  invitableRoles,
  ROLE_LABEL,
  STATUS_LABEL,
} from "@/lib/auth/permissions";
import { ActionForm } from "@/components/action-form";
import { Alert, Badge, Card, PageHeader } from "@/components/ui";
import { inviteMember } from "@/features/members/actions";
import { MemberRowForm } from "./member-row-form";
import { RevokeInvitationButton } from "./revoke-button";

export const metadata = { title: "Equipe" };

export default async function TeamPage({ params }: PageProps<"/clinica/[slug]/painel/equipe">) {
  const { slug } = await params;
  const ctx = await requireClinicMember(slug);
  const user = await getCurrentUser();
  const supabase = await createClient();
  const manage = can.manageTeam(ctx.role);

  const [{ data: members, error }, invitationsResult] = await Promise.all([
    supabase.rpc("list_clinic_members", { p_clinic_id: ctx.clinicId }),
    can.viewInvitations(ctx.role)
      ? supabase
          .from("clinic_invitations")
          .select("id, email, role, expires_at")
          .eq("clinic_id", ctx.clinicId)
          .is("accepted_at", null)
          .is("revoked_at", null)
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as { id: string; email: string; role: keyof typeof ROLE_LABEL; expires_at: string }[] }),
  ]);
  const invitations = invitationsResult.data ?? [];

  return (
    <>
      <PageHeader title="Equipe" description="Pessoas com acesso ao painel desta clínica." />
      {error ? <Alert tone="error">Não foi possível carregar a equipe.</Alert> : null}

      <Card className="overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-6 py-3 font-medium">Pessoa</th>
              <th className="px-6 py-3 font-medium">{manage ? "Papel e status" : "Papel"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {(members ?? []).map((m) => {
              const isSelf = m.user_id === user?.id;
              const editable = canChangeMember(ctx.role, m.role, isSelf);
              return (
                <tr key={m.id} data-testid="member-row">
                  <td className="px-6 py-3">
                    <p className="font-medium text-neutral-900">
                      {m.full_name ?? "Sem nome"} {isSelf ? <span className="text-xs font-normal text-neutral-500">(você)</span> : null}
                    </p>
                    <p className="text-xs text-neutral-500">{m.email}</p>
                  </td>
                  <td className="px-6 py-3">
                    {editable ? (
                      <MemberRowForm memberId={m.id} role={m.role} status={m.status} roles={assignableRoles(ctx.role)} />
                    ) : (
                      <div className="flex items-center gap-2">
                        <Badge>{ROLE_LABEL[m.role]}</Badge>
                        {m.status !== "active" ? <Badge tone="red">{STATUS_LABEL[m.status]}</Badge> : null}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {manage ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-1 text-base font-semibold text-neutral-900">Convidar pessoa</h2>
            <p className="mb-4 text-sm text-neutral-500">Gera um link de convite válido por 7 dias para você enviar.</p>
            <ActionForm
              action={inviteMember}
              submitLabel="Gerar convite"
              resetOnSuccess
              fields={[
                { name: "clinic_id", label: "", type: "hidden", defaultValue: ctx.clinicId },
                { name: "slug", label: "", type: "hidden", defaultValue: ctx.slug },
                { name: "email", label: "E-mail", type: "email", required: true },
                {
                  name: "role",
                  label: "Papel",
                  type: "select",
                  defaultValue: "reception",
                  options: invitableRoles(ctx.role).map((r) => ({ value: r, label: ROLE_LABEL[r] })),
                },
              ]}
            />
          </Card>
          <Card>
            <h2 className="mb-4 text-base font-semibold text-neutral-900">Convites pendentes</h2>
            {invitations.length === 0 ? (
              <p className="text-sm text-neutral-500">Nenhum convite pendente.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {invitations.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="text-sm font-medium text-neutral-900">{i.email}</p>
                      <p className="text-xs text-neutral-500">
                        {ROLE_LABEL[i.role]} · expira em {new Date(i.expires_at).toLocaleDateString("pt-BR")}
                      </p>
                    </div>
                    {i.role !== "owner" || ctx.role === "owner" ? <RevokeInvitationButton invitationId={i.id} /> : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : null}
    </>
  );
}

"use client";
import { useActionState } from "react";
import { Select } from "@/components/ui";
import { SubmitButton } from "@/components/ui/submit-button";
import { initialActionState } from "@/lib/errors";
import { updateMember } from "@/features/members/actions";
import { ROLE_LABEL, STATUS_LABEL, type ClinicRole, type MemberStatus } from "@/lib/auth/permissions";

/** Edição de papel/status de um membro (só aparece para quem pode alterar). */
export function MemberRowForm({
  memberId,
  role,
  status,
  roles,
}: {
  memberId: string;
  role: ClinicRole;
  status: MemberStatus;
  roles: ClinicRole[];
}) {
  const [state, action] = useActionState(updateMember, initialActionState);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="member_id" value={memberId} />
      <Select name="role" defaultValue={role} aria-label="Papel" className="h-9 w-40">
        {roles.map((r) => (
          <option key={r} value={r}>{ROLE_LABEL[r]}</option>
        ))}
      </Select>
      <Select name="status" defaultValue={status} aria-label="Status" className="h-9 w-36">
        {(["active", "disabled"] as const).map((s) => (
          <option key={s} value={s}>{STATUS_LABEL[s]}</option>
        ))}
      </Select>
      <SubmitButton variant="secondary" className="h-9" pendingText="…">Salvar</SubmitButton>
      {state.message ? (
        <span role="status" className={state.ok ? "text-xs text-emerald-700" : "text-xs text-red-600"}>{state.message}</span>
      ) : null}
    </form>
  );
}

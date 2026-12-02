"use client";
import { useActionState } from "react";
import { SubmitButton } from "@/components/ui/submit-button";
import { initialActionState } from "@/lib/errors";
import { revokeInvitation } from "@/features/members/actions";

export function RevokeInvitationButton({ invitationId }: { invitationId: string }) {
  const [state, action] = useActionState(revokeInvitation, initialActionState);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="invitation_id" value={invitationId} />
      <SubmitButton variant="ghost" className="h-8 px-3 text-red-700" pendingText="…">Cancelar convite</SubmitButton>
      {!state.ok && state.message ? <span className="text-xs text-red-600">{state.message}</span> : null}
    </form>
  );
}

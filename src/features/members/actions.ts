"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { clinicUrl } from "@/lib/env";
import { userMessage, type ActionState } from "@/lib/errors";
import type { ClinicRole, MemberStatus } from "@/lib/auth/permissions";
import { emailSchema, fieldErrors, formToObject, roleSchema, slugSchema, uuidSchema } from "@/lib/validation";

const inviteSchema = z.object({
  clinic_id: uuidSchema,
  slug: slugSchema,
  email: emailSchema,
  role: roleSchema,
});

/** Convida um membro. Devolve o link para quem convidou copiar e enviar. */
export async function inviteMember(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = inviteSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("create_invitation", {
    p_clinic_id: v.clinic_id,
    p_email: v.email,
    p_role: v.role as ClinicRole,
  });
  if (error || !token) return { ok: false, message: userMessage(error) };
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: `Convite criado para ${v.email}. Copie o link abaixo e envie para a pessoa. Ele vale por 7 dias.`,
    data: { inviteUrl: clinicUrl(v.slug, `/convite/${token}`) },
  };
}

export async function revokeInvitation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ invitation_id: uuidSchema }).safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: "Convite inválido." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_invitation", { p_invitation_id: parsed.data.invitation_id });
  if (error) return { ok: false, message: userMessage(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Convite cancelado." };
}

const updateSchema = z.object({
  member_id: uuidSchema,
  role: roleSchema,
  status: z.enum(["active", "disabled"]),
});

export async function updateMember(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = updateSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: "Dados inválidos." };
  const v = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_member", {
    p_member_id: v.member_id,
    p_role: v.role as ClinicRole,
    p_status: v.status as MemberStatus,
  });
  if (error) return { ok: false, message: userMessage(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Membro atualizado." };
}

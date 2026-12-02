"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { clinicUrl } from "@/lib/env";
import { userMessage, type ActionState } from "@/lib/errors";
import {
  emailSchema,
  fieldErrors,
  formToObject,
  nameSchema,
  optionalEmail,
  optionalPhone,
  slugSchema,
  timezoneSchema,
  uuidSchema,
} from "@/lib/validation";

// Todas as funções chamam RPCs que validam a permissão no banco.
// A checagem de papel aqui é só para mensagens melhores; a garantia é o banco.

const createClinicSchema = z.object({
  name: nameSchema,
  slug: slugSchema,
  owner_email: emailSchema,
  contact_email: optionalEmail,
  contact_phone: optionalPhone,
});

/** Superadmin: cadastra clínica + convite do proprietário. Devolve o link do convite. */
export async function createClinic(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = createClinicSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_clinic", {
    p_name: v.name,
    p_slug: v.slug,
    p_owner_email: v.owner_email,
    p_contact_email: v.contact_email,
    p_contact_phone: v.contact_phone,
  });
  const row = data?.[0];
  if (error || !row) return { ok: false, message: userMessage(error) };

  revalidatePath("/", "layout");
  return {
    ok: true,
    message: `Clínica "${v.name}" cadastrada.`,
    data: {
      clinicId: row.clinic_id,
      inviteUrl: clinicUrl(v.slug, `/convite/${row.invitation_token}`),
      ownerEmail: v.owner_email,
      clinicUrl: clinicUrl(v.slug),
    },
  };
}

const adminUpdateSchema = z.object({
  clinic_id: uuidSchema,
  name: nameSchema,
  slug: slugSchema,
  contact_email: optionalEmail,
  contact_phone: optionalPhone,
});

export async function adminUpdateClinic(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = adminUpdateSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_clinic", {
    p_clinic_id: v.clinic_id,
    p_name: v.name,
    p_slug: v.slug,
    p_contact_email: v.contact_email,
    p_contact_phone: v.contact_phone,
  });
  if (error) return { ok: false, message: userMessage(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Dados da clínica salvos." };
}

const statusSchema = z.object({
  clinic_id: uuidSchema,
  status: z.enum(["active", "suspended"]),
  reason: z.string().trim().max(500).optional(),
});

export async function setClinicStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = statusSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  if (v.status === "suspended" && !v.reason) {
    return { ok: false, fieldErrors: { reason: ["Informe o motivo da suspensão."] } };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_clinic_status", {
    p_clinic_id: v.clinic_id,
    p_status: v.status,
    p_reason: v.reason,
  });
  if (error) return { ok: false, message: userMessage(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: v.status === "suspended" ? "Clínica suspensa." : "Clínica reativada." };
}

const ownerInviteSchema = z.object({ clinic_id: uuidSchema, slug: slugSchema, email: emailSchema });

export async function adminCreateOwnerInvitation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = ownerInviteSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("admin_create_owner_invitation", {
    p_clinic_id: v.clinic_id,
    p_email: v.email,
  });
  if (error || !token) return { ok: false, message: userMessage(error) };
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: `Novo convite de proprietário criado para ${v.email}. Convites anteriores para este e-mail foram cancelados.`,
    data: { inviteUrl: clinicUrl(v.slug, `/convite/${token}`) },
  };
}

const profileSchema = z.object({
  clinic_id: uuidSchema,
  name: nameSchema,
  contact_email: optionalEmail,
  contact_phone: optionalPhone,
  timezone: timezoneSchema,
});

/** Proprietário/administrador: dados básicos da clínica. */
export async function updateClinicProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = profileSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_clinic_profile", {
    p_clinic_id: v.clinic_id,
    p_name: v.name,
    p_contact_email: (v.contact_email ?? null) as string,
    p_contact_phone: (v.contact_phone ?? null) as string,
    p_timezone: v.timezone,
  });
  if (error) return { ok: false, message: userMessage(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Dados da clínica salvos." };
}

"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { GENERIC_ERROR, userMessage, type ActionState } from "@/lib/errors";
import { requestOrigin } from "@/lib/request-origin";
import {
  emailSchema,
  fieldErrors,
  formToObject,
  nameSchema,
  optionalPhone,
  passwordSchema,
} from "@/lib/validation";

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "Informe a senha." }),
});

const INVALID_LOGIN = "E-mail ou senha incorretos.";

/** Login da equipe no subdomínio da clínica. */
export async function signInToClinic(slug: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { ok: false, message: error.code === "email_not_confirmed" ? "Confirme seu e-mail antes de entrar." : INVALID_LOGIN };
  }

  const { data: ctx } = await supabase.rpc("get_my_clinic_context", { p_slug: slug });
  const row = ctx?.[0];
  if (!row || row.member_status !== "active" || row.clinic_status !== "active") {
    await supabase.auth.signOut({ scope: "local" });
    return {
      ok: false,
      message:
        row?.clinic_status === "suspended"
          ? "Esta clínica está suspensa. Entre em contato com o suporte da plataforma."
          : "Este usuário não tem acesso a esta clínica.",
    };
  }

  await supabase.rpc("log_auth_event", { p_clinic_id: row.clinic_id, p_action: "auth.login" });
  redirect("/painel");
}

/** Login do superadministrador em admin.<domínio>. */
export async function signInToPlatform(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, message: INVALID_LOGIN };

  const { data: isAdmin } = await supabase.rpc("is_platform_admin");
  if (isAdmin !== true) {
    await supabase.auth.signOut({ scope: "local" });
    return { ok: false, message: "Acesso restrito ao superadministrador." };
  }
  await supabase.rpc("log_auth_event", { p_clinic_id: null as unknown as string, p_action: "auth.login" });
  redirect("/");
}

/** Sair: registra o evento (quando há clínica) e encerra a sessão. */
export async function signOut(formData: FormData) {
  const supabase = await createClient();
  const clinicId = formData.get("clinic_id");
  if (typeof clinicId === "string" && z.uuid().safeParse(clinicId).success) {
    await supabase.rpc("log_auth_event", { p_clinic_id: clinicId, p_action: "auth.logout" });
  }
  await supabase.auth.signOut({ scope: "local" });
  redirect("/entrar");
}

/** Envia o e-mail de redefinição. Resposta sempre igual, para não revelar quais e-mails existem. */
export async function requestPasswordReset(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ email: emailSchema }).safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const origin = await requestOrigin();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=/redefinir-senha`,
  });
  return {
    ok: true,
    message: "Se este e-mail estiver cadastrado, você receberá um link para criar uma nova senha.",
  };
}

const newPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], error: "As senhas não conferem." });

/** Define nova senha para o usuário logado (após link de recuperação ou em "Minha conta"). */
export async function updatePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = newPasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: "Sua sessão expirou. Solicite um novo link." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return {
      ok: false,
      message: error.code === "same_password" ? "A nova senha precisa ser diferente da atual." : GENERIC_ERROR,
    };
  }
  return { ok: true, message: "Senha alterada com sucesso." };
}

const profileSchema = z.object({ full_name: nameSchema, phone: optionalPhone });

export async function updateMyProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = profileSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_my_profile", {
    p_full_name: parsed.data.full_name,
    p_phone: (parsed.data.phone ?? null) as string,
  });
  if (error) return { ok: false, message: userMessage(error) };
  return { ok: true, message: "Dados atualizados." };
}

// ---------------------------------------------------------------------------
// Convites
// ---------------------------------------------------------------------------

async function invitationEmail(token: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_invitation", { p_token: token });
  const inv = data?.[0];
  return inv && inv.state === "pending" ? inv : null;
}

async function acceptAndEnter(token: string): Promise<ActionState> {
  const supabase = await createClient();
  const { data: slug, error } = await supabase.rpc("accept_invitation", { p_token: token });
  if (error || !slug) return { ok: false, message: userMessage(error) };
  const { data: ctx } = await supabase.rpc("get_my_clinic_context", { p_slug: slug });
  if (ctx?.[0]) await supabase.rpc("log_auth_event", { p_clinic_id: ctx[0].clinic_id, p_action: "auth.login" });
  redirect("/painel");
}

/** Cria a conta a partir do convite e, se a sessão já estiver ativa, aceita o convite. */
export async function signUpFromInvitation(token: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z
    .object({ full_name: nameSchema, password: passwordSchema, confirm: z.string() })
    .refine((v) => v.password === v.confirm, { path: ["confirm"], error: "As senhas não conferem." });
  const parsed = schema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const inv = await invitationEmail(token);
  if (!inv) return { ok: false, message: "Este convite não está mais válido." };

  const supabase = await createClient();
  const origin = await requestOrigin();
  const { data, error } = await supabase.auth.signUp({
    email: inv.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.full_name },
      emailRedirectTo: `${origin}/auth/callback?next=/convite/${token}`,
    },
  });
  if (error) {
    if (error.code === "user_already_exists") {
      return { ok: false, message: "Já existe uma conta com este e-mail. Use a opção \"Já tenho conta\"." };
    }
    if (error.code === "weak_password") return { ok: false, message: "Escolha uma senha mais forte." };
    return { ok: false, message: GENERIC_ERROR };
  }
  if (!data.session) {
    return {
      ok: true,
      message:
        "Conta criada. Enviamos um e-mail de confirmação para " +
        inv.email +
        ". Depois de confirmar, abra este link de convite novamente para entrar.",
    };
  }
  return acceptAndEnter(token);
}

/** Entra com conta existente e aceita o convite. */
export async function signInFromInvitation(token: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ password: z.string().min(1, { error: "Informe a senha." }) }).safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  const inv = await invitationEmail(token);
  if (!inv) return { ok: false, message: "Este convite não está mais válido." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: inv.email, password: parsed.data.password });
  if (error) return { ok: false, message: INVALID_LOGIN };
  return acceptAndEnter(token);
}

/** Usuário já logado com o e-mail do convite. */
export async function acceptInvitation(token: string, _prev: ActionState): Promise<ActionState> {
  return acceptAndEnter(token);
}

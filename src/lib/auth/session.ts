import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { ClinicRole, MemberStatus } from "./permissions";

/** Usuário autenticado, validado no servidor do Supabase Auth (não só pelo cookie). */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
});

export const isPlatformAdmin = cache(async () => {
  const user = await getCurrentUser();
  if (!user) return false;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("is_platform_admin");
  return !error && data === true;
});

/** Exige superadmin; caso contrário manda para o login do admin. */
export async function requirePlatformAdmin() {
  const user = await getCurrentUser();
  if (!user || !(await isPlatformAdmin())) redirect("/entrar");
  return user;
}

export type ClinicContext = {
  clinicId: string;
  slug: string;
  name: string;
  clinicStatus: "active" | "suspended";
  role: ClinicRole;
  memberStatus: MemberStatus;
};

/** Vínculo do usuário logado com a clínica do subdomínio (ou null). */
export const getClinicContext = cache(async (slug: string): Promise<ClinicContext | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_clinic_context", { p_slug: slug });
  const row = data?.[0];
  if (error || !row) return null;
  return {
    clinicId: row.clinic_id,
    slug: row.slug,
    name: row.name,
    clinicStatus: row.clinic_status,
    role: row.role,
    memberStatus: row.member_status,
  };
});

/** Exige membro ativo de clínica ativa; caso contrário, volta ao login da clínica. */
export async function requireClinicMember(slug: string): Promise<ClinicContext> {
  const ctx = await getClinicContext(slug);
  if (!ctx || ctx.memberStatus !== "active" || ctx.clinicStatus !== "active") {
    redirect("/entrar");
  }
  return ctx;
}

export const getPublicClinic = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_clinic", { p_slug: slug });
  if (error) throw new Error("Falha ao carregar a clínica.");
  return data?.[0] ?? null;
});

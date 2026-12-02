import type { Database } from "@/types/database";

export type ClinicRole = Database["public"]["Enums"]["clinic_role"];
export type MemberStatus = Database["public"]["Enums"]["member_status"];

export const ROLE_LABEL: Record<ClinicRole, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  reception: "Recepção",
  professional: "Profissional",
};

export const STATUS_LABEL: Record<MemberStatus, string> = {
  active: "Ativo",
  disabled: "Desativado",
};

export const ALL_ROLES: ClinicRole[] = ["owner", "admin", "reception", "professional"];

/**
 * Matriz de permissões usada pela interface (esconder/mostrar ações).
 * A garantia real está no banco (RLS + funções RPC); estas funções
 * espelham as mesmas regras e são cobertas por testes.
 */
export const can = {
  editClinic: (role: ClinicRole) => role === "owner" || role === "admin",
  manageTeam: (role: ClinicRole) => role === "owner" || role === "admin",
  viewAudit: (role: ClinicRole) => role === "owner" || role === "admin",
  viewInvitations: (role: ClinicRole) => role === "owner" || role === "admin",
};

/** Papéis que `actor` pode atribuir num convite. */
export function invitableRoles(actor: ClinicRole): ClinicRole[] {
  if (actor === "owner") return ALL_ROLES;
  if (actor === "admin") return ["admin", "reception", "professional"];
  return [];
}

/** Pode `actor` alterar papel/status de um membro com papel `target`? */
export function canChangeMember(actor: ClinicRole, target: ClinicRole, isSelf: boolean): boolean {
  if (isSelf) return false;
  if (actor === "owner") return true;
  if (actor === "admin") return target === "reception" || target === "professional";
  return false;
}

/** Papéis que `actor` pode atribuir ao editar um membro existente. */
export function assignableRoles(actor: ClinicRole): ClinicRole[] {
  if (actor === "owner") return ALL_ROLES;
  if (actor === "admin") return ["admin", "reception", "professional"];
  return [];
}

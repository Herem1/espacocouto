import { describe, expect, it } from "vitest";
import { assignableRoles, can, canChangeMember, invitableRoles } from "@/lib/auth/permissions";

describe("matriz de permissões", () => {
  it("só proprietário e administrador gerenciam a clínica", () => {
    expect(can.editClinic("owner")).toBe(true);
    expect(can.editClinic("admin")).toBe(true);
    expect(can.editClinic("reception")).toBe(false);
    expect(can.manageTeam("professional")).toBe(false);
    expect(can.viewAudit("reception")).toBe(false);
  });

  it("administrador não convida nem define proprietário", () => {
    expect(invitableRoles("owner")).toContain("owner");
    expect(invitableRoles("admin")).not.toContain("owner");
    expect(invitableRoles("reception")).toEqual([]);
    expect(assignableRoles("admin")).not.toContain("owner");
  });

  it("administrador só altera recepção e profissionais; ninguém altera a si mesmo", () => {
    expect(canChangeMember("owner", "admin", false)).toBe(true);
    expect(canChangeMember("owner", "owner", true)).toBe(false);
    expect(canChangeMember("admin", "owner", false)).toBe(false);
    expect(canChangeMember("admin", "admin", false)).toBe(false);
    expect(canChangeMember("admin", "reception", false)).toBe(true);
    expect(canChangeMember("reception", "professional", false)).toBe(false);
  });
});

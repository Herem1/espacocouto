import { Card } from "@/components/ui";
import type { Json } from "@/types/database";
import { ROLE_LABEL, STATUS_LABEL } from "@/lib/auth/permissions";

const ACTION_LABEL: Record<string, string> = {
  "auth.login": "Login",
  "auth.logout": "Saída",
  "clinic.created": "Clínica cadastrada",
  "clinic.updated": "Cadastro da clínica alterado",
  "clinic.suspended": "Clínica suspensa",
  "clinic.reactivated": "Clínica reativada",
  "clinic.profile_updated": "Dados da clínica alterados",
  "invitation.created": "Convite criado",
  "invitation.revoked": "Convite cancelado",
  "invitation.accepted": "Convite aceito",
  "member.updated": "Membro alterado",
};

export type AuditRow = {
  id: number;
  action: string;
  created_at: string;
  metadata: Json;
  actor_label: string;
  clinic_label?: string;
};

const KEY_LABEL: Record<string, string> = {
  role: "Papel",
  email: "E-mail",
  name: "Nome",
  slug: "Endereço",
  reason: "Motivo",
  timezone: "Fuso",
  old_role: "Papel anterior",
  new_role: "Novo papel",
  old_status: "Status anterior",
  new_status: "Novo status",
  old_slug: "Endereço anterior",
  new_slug: "Novo endereço",
  old_name: "Nome anterior",
  new_name: "Novo nome",
};

const VALUE_LABEL: Record<string, string> = {
  ...ROLE_LABEL,
  ...STATUS_LABEL,
};

function describe(meta: Json): string {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return "";
  return Object.entries(meta)
    .filter(([, v]) => v !== null && v !== "")
    .map(([k, v]) => {
      const value = typeof v === "object" ? JSON.stringify(v) : String(v);
      return `${KEY_LABEL[k] ?? k}: ${VALUE_LABEL[value] ?? value}`;
    })
    .join(" · ");
}

export function AuditTable({ rows, showClinic = false, timezone = "America/Sao_Paulo" }: { rows: AuditRow[]; showClinic?: boolean; timezone?: string }) {
  if (rows.length === 0) {
    return (
      <Card>
        <p className="text-sm text-neutral-600">Nenhum registro ainda.</p>
      </Card>
    );
  }
  const fmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: timezone });
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500">
          <tr>
            <th className="px-6 py-3 font-medium">Quando</th>
            <th className="px-6 py-3 font-medium">Ação</th>
            {showClinic ? <th className="px-6 py-3 font-medium">Clínica</th> : null}
            <th className="px-6 py-3 font-medium">Quem</th>
            <th className="px-6 py-3 font-medium">Detalhes</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100">
          {rows.map((r) => (
            <tr key={r.id} className="align-top">
              <td className="whitespace-nowrap px-6 py-3 text-neutral-500">{fmt.format(new Date(r.created_at))}</td>
              <td className="px-6 py-3 font-medium text-neutral-900">{ACTION_LABEL[r.action] ?? r.action}</td>
              {showClinic ? <td className="px-6 py-3">{r.clinic_label ?? "—"}</td> : null}
              <td className="px-6 py-3 text-neutral-700">{r.actor_label}</td>
              <td className="px-6 py-3 text-xs text-neutral-500">{describe(r.metadata)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

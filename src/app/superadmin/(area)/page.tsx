import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Alert, Badge, Card, PageHeader } from "@/components/ui";
import { clinicUrl } from "@/lib/env";

export const metadata = { title: "Clínicas · Superadmin" };

export default async function ClinicsListPage() {
  const supabase = await createClient();
  const { data: clinics, error } = await supabase.rpc("admin_list_clinics");

  return (
    <>
      <PageHeader
        title="Clínicas"
        description="Cadastro das clínicas da plataforma. Dados pessoais da equipe e dos clientes não aparecem aqui."
        actions={
          <Link href="/clinicas/nova" className="inline-flex h-10 items-center rounded-lg bg-neutral-900 px-4 text-sm font-medium text-white hover:bg-neutral-800">
            Nova clínica
          </Link>
        }
      />
      {error ? <Alert tone="error">Não foi possível carregar as clínicas.</Alert> : null}
      {clinics && clinics.length === 0 ? (
        <Card>
          <p className="text-sm text-neutral-600">Nenhuma clínica cadastrada ainda.</p>
        </Card>
      ) : null}
      {clinics && clinics.length > 0 ? (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-6 py-3 font-medium">Clínica</th>
                <th className="px-6 py-3 font-medium">Endereço</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Membros ativos</th>
                <th className="px-6 py-3 font-medium">Convites pendentes</th>
                <th className="px-6 py-3 font-medium">Cadastro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {clinics.map((c) => (
                <tr key={c.id}>
                  <td className="px-6 py-3">
                    <Link href={`/clinicas/${c.id}`} className="font-medium text-neutral-900 hover:underline">{c.name}</Link>
                  </td>
                  <td className="px-6 py-3 font-mono text-xs text-neutral-600">
                    <a href={clinicUrl(c.slug)} className="hover:underline" target="_blank" rel="noreferrer">{c.slug}</a>
                  </td>
                  <td className="px-6 py-3">
                    {c.status === "active" ? <Badge tone="green">Ativa</Badge> : <Badge tone="red">Suspensa</Badge>}
                  </td>
                  <td className="px-6 py-3 tabular-nums">{c.active_members}</td>
                  <td className="px-6 py-3 tabular-nums">{c.pending_invitations}</td>
                  <td className="px-6 py-3 text-neutral-500">{new Date(c.created_at).toLocaleDateString("pt-BR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}
    </>
  );
}

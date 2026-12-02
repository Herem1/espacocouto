import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Card, PageHeader } from "@/components/ui";
import { createClinic } from "@/features/clinics/actions";

export const metadata = { title: "Nova clínica · Superadmin" };

export default function NewClinicPage() {
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "seudominio.com.br";
  return (
    <>
      <PageHeader
        title="Nova clínica"
        description="Ao salvar, é gerado um link de convite para o proprietário criar a senha. Copie e envie para ele."
        actions={<Link href="/" className="text-sm text-neutral-600 hover:underline">Voltar</Link>}
      />
      <Card className="max-w-xl">
        <ActionForm
          action={createClinic}
          submitLabel="Cadastrar clínica"
          pendingText="Cadastrando…"
          resetOnSuccess
          linkLabel="Link de convite do proprietário"
          fields={[
            { name: "name", label: "Nome da clínica", required: true },
            { name: "slug", label: "Endereço", required: true, placeholder: "minha-clinica", suffix: `.${root}`, hint: "Letras minúsculas, números e hífen. Não poderá ser usado por outra clínica." },
            { name: "owner_email", label: "E-mail do proprietário", type: "email", required: true },
            { name: "contact_email", label: "E-mail de contato da clínica (opcional)", type: "email" },
            { name: "contact_phone", label: "Telefone da clínica (opcional)", type: "tel", placeholder: "(11) 99999-9999" },
          ]}
        />
      </Card>
    </>
  );
}

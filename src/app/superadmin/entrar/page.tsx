import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Card } from "@/components/ui";
import { signInToPlatform } from "@/features/auth/actions";
import { isPlatformAdmin } from "@/lib/auth/session";

export const metadata = { title: "Entrar · Superadmin" };

export default async function AdminLoginPage() {
  if (await isPlatformAdmin()) redirect("/");
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-sm">
        <h1 className="text-xl font-semibold text-neutral-900">Administração da plataforma</h1>
        <p className="mt-1 mb-6 text-sm text-neutral-500">Acesso exclusivo do superadministrador.</p>
        <ActionForm
          action={signInToPlatform}
          submitLabel="Entrar"
          pendingText="Entrando…"
          fields={[
            { name: "email", label: "E-mail", type: "email", autoComplete: "email", required: true },
            { name: "password", label: "Senha", type: "password", autoComplete: "current-password", required: true },
          ]}
        />
      </Card>
    </main>
  );
}

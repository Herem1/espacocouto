import { requireClinicMember, getCurrentUser } from "@/lib/auth/session";
import { can, ROLE_LABEL } from "@/lib/auth/permissions";
import { signOut } from "@/features/auth/actions";
import { Button } from "@/components/ui";
import { SidebarNav, type NavItem } from "./sidebar-nav";

/**
 * Painel administrativo da clínica. Exige membro ativo (checado no servidor
 * a cada requisição). O menu mostra só o que já funciona e o que o papel permite.
 */
export default async function PanelLayout({ children, params }: LayoutProps<"/clinica/[slug]/painel">) {
  const { slug } = await params;
  const ctx = await requireClinicMember(slug);
  const user = await getCurrentUser();

  const items: NavItem[] = [
    { href: "/painel", label: "Clínica" },
    { href: "/painel/equipe", label: "Equipe" },
    ...(can.viewAudit(ctx.role) ? [{ href: "/painel/auditoria", label: "Auditoria" }] : []),
    { href: "/painel/conta", label: "Minha conta" },
  ];

  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-neutral-200 bg-white md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-r md:border-b-0">
        <div className="flex h-full flex-col gap-4 p-4">
          <div className="px-3 pt-2">
            <p className="truncate font-semibold text-neutral-900">{ctx.name}</p>
            <p className="text-xs text-neutral-500">{ROLE_LABEL[ctx.role]}</p>
          </div>
          <SidebarNav items={items} />
          <div className="mt-auto hidden space-y-2 px-3 md:block">
            <p className="truncate text-xs text-neutral-500">{user?.email}</p>
            <form action={signOut}>
              <input type="hidden" name="clinic_id" value={ctx.clinicId} />
              <Button type="submit" variant="secondary" className="w-full">Sair</Button>
            </form>
          </div>
        </div>
      </aside>
      <main className="flex-1 px-4 py-8 md:px-10">
        <div className="mx-auto max-w-4xl">{children}</div>
        <form action={signOut} className="mt-10 md:hidden">
          <input type="hidden" name="clinic_id" value={ctx.clinicId} />
          <Button type="submit" variant="secondary" className="w-full">Sair</Button>
        </form>
      </main>
    </div>
  );
}

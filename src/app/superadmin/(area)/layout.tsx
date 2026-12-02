import Link from "next/link";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { signOut } from "@/features/auth/actions";
import { Button } from "@/components/ui";

export default async function SuperadminLayout({ children }: LayoutProps<"/superadmin">) {
  const user = await requirePlatformAdmin();
  return (
    <div className="min-h-screen">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-6">
          <nav className="flex items-center gap-6 text-sm">
            <span className="font-semibold text-neutral-900">Superadmin</span>
            <Link href="/" className="text-neutral-600 hover:text-neutral-900">Clínicas</Link>
            <Link href="/auditoria" className="text-neutral-600 hover:text-neutral-900">Auditoria</Link>
          </nav>
          <div className="flex items-center gap-3 text-sm text-neutral-500">
            <span className="hidden sm:inline">{user.email}</span>
            <form action={signOut}>
              <Button variant="ghost" type="submit" className="h-8 px-3">Sair</Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}

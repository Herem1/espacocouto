import type { ReactNode } from "react";
import { Card } from "@/components/ui";

export function AuthShell({ clinicName, title, subtitle, children }: { clinicName: string; title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <p className="mb-4 text-center text-sm font-medium text-neutral-500">{clinicName}</p>
        <Card>
          <h1 className="text-xl font-semibold text-neutral-900">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-neutral-500">{subtitle}</p> : null}
          <div className="mt-6">{children}</div>
        </Card>
      </div>
    </main>
  );
}

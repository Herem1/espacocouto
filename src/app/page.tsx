import Link from "next/link";

/** Domínio raiz: apresentação da plataforma. */
export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-wide text-neutral-500">Plataforma para clínicas</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-neutral-900">
        Agendamento online e gestão para clínicas de estética
      </h1>
      <p className="mt-4 text-neutral-600">
        Cada clínica tem o próprio endereço, por exemplo <span className="font-mono text-neutral-900">suaclinica.{process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "seudominio.com.br"}</span>.
        A equipe acessa o painel pelo endereço da clínica, em <span className="font-mono">/entrar</span>.
      </p>
      <p className="mt-8 text-sm text-neutral-500">
        <Link href="/privacidade" className="underline underline-offset-4 hover:text-neutral-900">
          Política de privacidade
        </Link>
      </p>
    </main>
  );
}

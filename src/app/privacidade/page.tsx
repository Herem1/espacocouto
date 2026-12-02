export const metadata = { title: "Política de privacidade" };

/**
 * Estrutura da política de privacidade (LGPD).
 * O texto jurídico definitivo precisa ser revisado pelo responsável da plataforma.
 */
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-neutral-800">
      <h1 className="text-3xl font-semibold tracking-tight text-neutral-900">Política de privacidade</h1>
      <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Rascunho em revisão. Este texto ainda não foi validado juridicamente.
      </p>
      <section className="mt-8 space-y-6 text-sm leading-6">
        <div>
          <h2 className="text-base font-semibold text-neutral-900">Quem trata os dados</h2>
          <p>
            Cada clínica é a controladora dos dados dos seus clientes. A plataforma atua como operadora, armazenando e
            processando os dados somente para prestar o serviço de agendamento e gestão.
          </p>
        </div>
        <div>
          <h2 className="text-base font-semibold text-neutral-900">Dados coletados</h2>
          <p>
            Equipe das clínicas: nome, e-mail, telefone e registros de acesso. Clientes das clínicas (a partir das
            próximas etapas): nome, telefone, e-mail opcional e histórico de agendamentos.
          </p>
        </div>
        <div>
          <h2 className="text-base font-semibold text-neutral-900">Isolamento e segurança</h2>
          <p>
            Os dados de cada clínica são isolados no banco de dados por regras de segurança em nível de linha. A
            administração da plataforma não acessa dados pessoais dos clientes das clínicas.
          </p>
        </div>
        <div>
          <h2 className="text-base font-semibold text-neutral-900">Direitos do titular</h2>
          <p>
            O titular pode solicitar acesso, correção ou exclusão dos seus dados à clínica em que é atendido, que
            responderá dentro dos prazos da LGPD.
          </p>
        </div>
      </section>
    </main>
  );
}

/**
 * Converte erros do Supabase/Postgres em mensagens seguras para a tela.
 * As funções do banco levantam mensagens em português terminadas em ponto,
 * pensadas para o usuário; qualquer outra coisa vira uma mensagem genérica
 * (nunca expomos detalhes internos).
 */
const USER_FACING_CODES = new Set(["42501", "P0001", "P0002", "22023", "23505"]);

export const GENERIC_ERROR = "Não foi possível concluir a operação. Tente novamente.";

export function userMessage(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return GENERIC_ERROR;
  const msg = error.message ?? "";
  if (error.code && USER_FACING_CODES.has(error.code) && /[.!]$/.test(msg) && !/^permission denied/i.test(msg)) {
    return msg;
  }
  return GENERIC_ERROR;
}

export type ActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[]>;
  data?: Record<string, string>;
  /** Valores digitados, devolvidos ao formulário quando o envio é recusado. */
  values?: Record<string, string>;
};
export const initialActionState: ActionState = { ok: false };

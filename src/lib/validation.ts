import { z } from "zod";
import { isValidSlug } from "@/lib/tenant/reserved";
import { ALL_ROLES } from "@/lib/auth/permissions";

/** Converte FormData em objeto simples (somente campos de texto). */
export function formToObject(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string") out[k] = v;
  return out;
}

export function fieldErrors(error: z.ZodError) {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}

const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Informe um e-mail válido." }));

/** Telefone: aceita (11) 99999-9999, +55 11 99999-9999 etc. e guarda só dígitos (com + opcional). */
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => (v.startsWith("+") ? "+" : "") + v.replace(/\D/g, ""))
  .refine((v) => /^\+?[0-9]{10,15}$/.test(v), { error: "Informe um telefone com DDD." });

export const optionalEmail = z.preprocess(emptyToUndefined, emailSchema.optional());
export const optionalPhone = z.preprocess(emptyToUndefined, phoneSchema.optional());

export const nameSchema = z
  .string()
  .trim()
  .min(2, { error: "Mínimo de 2 caracteres." })
  .max(120, { error: "Máximo de 120 caracteres." });

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine(isValidSlug, {
    error: "Use de 3 a 40 letras minúsculas, números ou hífen, sem começar/terminar com hífen. Alguns nomes são reservados.",
  });

export const passwordSchema = z
  .string()
  .min(8, { error: "A senha precisa ter pelo menos 8 caracteres." })
  .max(72, { error: "A senha pode ter no máximo 72 caracteres." });

export const roleSchema = z.enum(ALL_ROLES as [string, ...string[]], { error: "Papel inválido." });
export const uuidSchema = z.uuid({ error: "Identificador inválido." });

export const BRAZIL_TIMEZONES = [
  { value: "America/Sao_Paulo", label: "Brasília (SP, RJ, MG, Sul, GO, DF, BA…)" },
  { value: "America/Fortaleza", label: "Nordeste (CE, RN, PB, PI, MA)" },
  { value: "America/Recife", label: "Pernambuco" },
  { value: "America/Maceio", label: "Alagoas e Sergipe" },
  { value: "America/Belem", label: "Pará (leste) e Amapá" },
  { value: "America/Araguaina", label: "Tocantins" },
  { value: "America/Cuiaba", label: "Mato Grosso" },
  { value: "America/Campo_Grande", label: "Mato Grosso do Sul" },
  { value: "America/Manaus", label: "Amazonas" },
  { value: "America/Porto_Velho", label: "Rondônia" },
  { value: "America/Boa_Vista", label: "Roraima" },
  { value: "America/Rio_Branco", label: "Acre" },
  { value: "America/Noronha", label: "Fernando de Noronha" },
] as const;

export const timezoneSchema = z.enum(
  BRAZIL_TIMEZONES.map((t) => t.value) as [string, ...string[]],
  { error: "Fuso horário inválido." },
);

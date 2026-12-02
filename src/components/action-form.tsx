"use client";

import { useActionState } from "react";
import { Field, Input, Select, Textarea, cx } from "@/components/ui";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/form-message";
import { CopyField } from "@/components/copy-field";
import { initialActionState, type ActionState } from "@/lib/errors";

export type FormFieldConfig = {
  name: string;
  label: string;
  type?: "text" | "email" | "password" | "tel" | "select" | "textarea" | "hidden";
  defaultValue?: string;
  placeholder?: string;
  hint?: string;
  required?: boolean;
  readOnly?: boolean;
  autoComplete?: string;
  options?: ReadonlyArray<{ value: string; label: string }>;
  prefix?: string;
  suffix?: string;
};

/**
 * Formulário ligado a uma Server Action, com validação exibida por campo.
 * Toda validação real acontece no servidor (Zod + banco).
 */
export function ActionForm({
  action,
  fields,
  submitLabel,
  pendingText,
  variant = "primary",
  resetOnSuccess = false,
  linkLabel = "Link do convite",
  className,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  fields: FormFieldConfig[];
  submitLabel: string;
  pendingText?: string;
  variant?: "primary" | "secondary" | "danger";
  resetOnSuccess?: boolean;
  linkLabel?: string;
  className?: string;
}) {
  // Guarda o que foi digitado (exceto senhas) para não perder os dados quando
  // o servidor recusa o envio — o React limpa o formulário após cada ação.
  const [state, formAction] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const result = await action(prev, formData);
      if (result.ok && resetOnSuccess) return result;
      const values: Record<string, string> = {};
      for (const f of fields) {
        const v = formData.get(f.name);
        if (f.type !== "password" && f.type !== "hidden" && typeof v === "string") values[f.name] = v;
      }
      return { ...result, values };
    },
    initialActionState,
  );
  const formKey = resetOnSuccess && state.ok ? JSON.stringify(state.data ?? state.message) : "form";

  return (
    <div className={cx("space-y-4", className)}>
      <form key={formKey} action={formAction} className="space-y-4" noValidate>
        {fields.map((f) => {
          if (f.type === "hidden") return <input key={f.name} type="hidden" name={f.name} value={f.defaultValue ?? ""} />;
          const id = `f-${f.name}`;
          const errors = state.fieldErrors?.[f.name];
          const common = {
            id,
            name: f.name,
            defaultValue: state.values?.[f.name] ?? f.defaultValue,
            required: f.required,
            readOnly: f.readOnly,
            "aria-invalid": errors?.length ? true : undefined,
          };
          let control;
          if (f.type === "select") {
            control = (
              <Select {...common}>
                {f.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            );
          } else if (f.type === "textarea") {
            control = <Textarea {...common} rows={3} placeholder={f.placeholder} />;
          } else {
            const input = <Input {...common} type={f.type ?? "text"} placeholder={f.placeholder} autoComplete={f.autoComplete} />;
            control =
              f.prefix || f.suffix ? (
                <div className="flex items-center gap-2">
                  {f.prefix ? <span className="text-sm text-neutral-500">{f.prefix}</span> : null}
                  {input}
                  {f.suffix ? <span className="whitespace-nowrap text-sm text-neutral-500">{f.suffix}</span> : null}
                </div>
              ) : (
                input
              );
          }
          return (
            <Field key={f.name} label={f.label} htmlFor={id} hint={f.hint} errors={errors}>
              {control}
            </Field>
          );
        })}
        <FormMessage state={state} />
        <SubmitButton variant={variant} pendingText={pendingText}>
          {submitLabel}
        </SubmitButton>
      </form>
      {state.ok && state.data?.inviteUrl ? <CopyField value={state.data.inviteUrl} label={linkLabel} /> : null}
    </div>
  );
}

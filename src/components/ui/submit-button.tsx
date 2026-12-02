"use client";
import { useFormStatus } from "react-dom";
import { Button } from "./index";
import type { ComponentProps } from "react";

/** Botão de envio que desabilita enquanto a ação do servidor roda. */
export function SubmitButton({
  children,
  pendingText = "Salvando…",
  ...props
}: ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} aria-busy={pending} {...props}>
      {pending ? pendingText : children}
    </Button>
  );
}

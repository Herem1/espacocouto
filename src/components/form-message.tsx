import { Alert } from "@/components/ui";
import type { ActionState } from "@/lib/errors";

export function FormMessage({ state }: { state: ActionState }) {
  if (!state.message) return null;
  return <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>;
}

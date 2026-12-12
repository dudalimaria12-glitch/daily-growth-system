"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

/** Botão de envio que mostra "Salvando…" e evita clique duplo. */
export function SubmitButton({
  children,
  className,
  pendingText = "Salvando…",
  title,
  ...rest
}: {
  children: ReactNode;
  className?: string;
  pendingText?: string;
  title?: string;
  name?: string;
  value?: string;
  formAction?: (fd: FormData) => void | Promise<void>;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className} title={title} aria-label={title} {...rest}>
      {pending && pendingText ? pendingText : children}
    </button>
  );
}

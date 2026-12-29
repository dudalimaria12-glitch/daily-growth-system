"use client";

import { useActionState, useRef, useState } from "react";
import { Check, Copy, KeyRound, Link2Off } from "lucide-react";
import { createAssistantKey, removeAssistantKey, type AssistantKeyState } from "@/lib/actions/assistant";
import { SubmitButton } from "./submit-button";
import { btnCls, btnSoftCls } from "./ui";

function prompt(url: string) {
  return `Crie um conector personalizado para o meu aplicativo Duda OS e conecte nele:
Nome: Duda OS
Tipo: servidor MCP remoto (streamable HTTP)
URL: ${url}
Autenticação: chave no cabeçalho Authorization: Bearer
Peça a chave pelo campo seguro de credenciais, não aqui na conversa.
Depois, liste meus afazeres de hoje para testar. Sempre que eu pedir para anotar, ver, mudar ou concluir algo que preciso fazer, ou lançar e consultar receitas e gastos, use o Duda OS.`;
}

export function MuseKeyForm({ url, active, includePrivate }: { url: string; active: boolean; includePrivate: boolean }) {
  const [state, action] = useActionState<AssistantKeyState, FormData>(createAssistantKey, {});
  const key = active ? state.key : undefined;

  return (
    <>
      {state.error && (
        <p role="alert" className="mb-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      )}
      {key && (
        <ol className="mb-4 grid grid-cols-[minmax(0,1fr)] list-decimal gap-4 pl-5 text-sm">
          <li>
            <p className="mb-2">No aplicativo do Muse (não no WhatsApp), abra uma conversa nova e cole este texto:</p>
            <CopyBox value={prompt(url)} label="Copiar texto" />
          </li>
          <li>
            <p className="mb-2">Quando ele abrir o campo seguro de credenciais, cole a chave. Ela só aparece agora:</p>
            <CopyBox value={key} label="Copiar chave" />
          </li>
        </ol>
      )}
      <form action={action} className="grid justify-items-start gap-3">
        <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" name="include_private" defaultChecked={includePrivate} className="size-5 shrink-0 accent-brand" />
          Mostrar ao Muse também as tarefas das áreas privadas
        </label>
        <SubmitButton className={active ? btnSoftCls : btnCls} pendingText="Criando…">
          <KeyRound size={16} aria-hidden /> {active ? "Trocar a chave" : "Criar chave para o Muse"}
        </SubmitButton>
      </form>
      {active && (
        <>
          <p className="mt-2 max-w-[58ch] text-note text-pretty text-muted">
            Ao trocar, a chave antiga para de funcionar e a opção acima passa a valer.
          </p>
          <form action={removeAssistantKey} className="mt-4 border-t border-line pt-4">
            <SubmitButton className={btnSoftCls} pendingText="…">
              <Link2Off size={15} aria-hidden /> Desconectar o Muse
            </SubmitButton>
          </form>
        </>
      )}
    </>
  );
}

function CopyBox({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Sem permissão para copiar: o texto continua selecionável.
    }
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] justify-items-start gap-2">
      <pre className="w-full rounded-xl bg-surface-2 p-3 font-sans text-sm wrap-anywhere whitespace-pre-wrap select-all">{value}</pre>
      <button type="button" onClick={copy} className={btnSoftCls}>
        {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
        <span aria-live="polite">{copied ? "Copiado" : label}</span>
      </button>
    </div>
  );
}

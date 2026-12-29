import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { addDays } from "@/lib/dates";

/* Peças comuns às ferramentas do Muse: conferência dos campos e chamada ao banco. */

/** Erro que o assistente pode ler e corrigir. */
export class InputError extends Error {}
export class InvalidKeyError extends Error {}

/** Regra do banco que recusou o pedido (código "assistant_…"). */
export class DbRuleError extends Error {}

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

export function text(v: unknown, name: string, max: number) {
  if (typeof v !== "string") throw new InputError(`${name} precisa ser um texto.`);
  const s = v.trim();
  if (s.length > max) throw new InputError(`${name} passou de ${max} caracteres.`);
  return s;
}

export function day(v: unknown) {
  const s = text(v, "data", 10);
  const real = /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`)) && addDays(s, 0) === s;
  if (!real) throw new InputError(`data inválida: "${s}". Use AAAA-MM-DD.`);
  return s;
}

export async function rpc(fn: string, args: Obj) {
  const env = getSupabaseEnv();
  if (!env) throw new Error("Supabase não configurado");
  const db = createClient(env.url, env.key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.rpc(fn, args);
  if (!error) return data as unknown;
  if (error.message === "assistant_invalid_key") throw new InvalidKeyError();
  // Erros que as funções do banco levantam de propósito ("assistant_…"): cada ferramenta traduz os seus.
  if (error.message.startsWith("assistant_")) throw new DbRuleError(error.message);
  if (error.message.includes("fixed_bills_title_check")) throw new InputError("descricao de gasto fixo vai até 120 caracteres.");
  throw new Error(`${fn}: ${error.code} ${error.message}`);
}

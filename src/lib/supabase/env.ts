/**
 * Lê as variáveis públicas do Supabase. Retorna null quando o projeto ainda
 * não foi configurado (ou foi configurado com um endereço inválido), para que
 * o app mostre a tela de configuração em vez de quebrar.
 */
export function getSupabaseEnv() {
  const url = normalizeSupabaseUrl(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? runtimeEnv("NEXT_PUBLIC_SUPABASE_URL"),
  );
  const key = clean(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
      runtimeEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") ??
      runtimeEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  );
  if (!url || !key) return null;
  return { url, key };
}

export function isSupabaseConfigured() {
  return getSupabaseEnv() !== null;
}

/**
 * O Next troca `process.env.NEXT_PUBLIC_...` pelo valor que existia na hora do
 * build. Se a variável só foi cadastrada depois (ex.: como variável do Worker
 * na Cloudflare), o valor fica vazio. Lendo por nome dinâmico, o servidor pega
 * o valor de execução. Só roda no servidor (o Supabase não é usado no navegador).
 */
function runtimeEnv(name: string) {
  const env: Record<string, string | undefined> = process.env;
  return env[name];
}

/** Tira espaços, quebras de linha e aspas que costumam vir junto ao colar. */
function clean(value: string | undefined) {
  const v = value?.trim().replace(/^["']|["']$/g, "").trim();
  return v ? v : undefined;
}

/**
 * Aceita os erros mais comuns ao cadastrar a URL na hospedagem:
 * - só o ID do projeto (ex.: "abcd1234...");
 * - sem "https://" (ex.: "abcd1234.supabase.co");
 * - com caminho no final (ex.: ".../rest/v1/" ou "/").
 * Devolve a URL limpa (https://<id>.supabase.co) ou null se não der para usar.
 */
export function normalizeSupabaseUrl(raw: string | undefined) {
  let v = clean(raw);
  if (!v) return null;
  if (/^[a-z0-9]{20}$/.test(v)) v = `${v}.supabase.co`;
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    const u = new URL(v);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

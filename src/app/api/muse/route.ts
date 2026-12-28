import { handleMessage, InvalidKeyError } from "@/lib/assistant/mcp";

/**
 * Endereço que o Muse usa (MCP por HTTP). Não usa o login do site: vale só a
 * chave criada em Configurações, enviada em "Authorization: Bearer <chave>".
 */
const MAX_BODY = 200_000;

function json(body: unknown, status: number, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

const unauthorized = () =>
  json({ error: "Chave ausente ou inválida. Crie uma em Configurações, no Duda OS." }, 401, { "WWW-Authenticate": 'Bearer realm="Duda OS"' });

function bearer(request: Request) {
  return /^Bearer\s+(duda_[\w-]{43})$/i.exec(request.headers.get("authorization")?.trim() ?? "")?.[1] ?? null;
}

export async function POST(request: Request) {
  const key = bearer(request);
  if (!key) return unauthorized();

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Pedido grande demais" } }, 413);
  let msg: unknown;
  try {
    msg = JSON.parse(raw);
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido" } }, 400);
  }

  try {
    const { status, body } = await handleMessage(key, msg);
    return body ? json(body, status) : new Response(null, { status });
  } catch (e) {
    if (e instanceof InvalidKeyError) return unauthorized();
    console.error("[muse]", e instanceof Error ? e.message : e);
    return json({ jsonrpc: "2.0", id: null, error: { code: -32603, message: "Erro interno" } }, 500);
  }
}

/** Sem canal de eventos: o protocolo pede 405 aqui. Sem chave, 401. */
export function GET(request: Request) {
  if (!bearer(request)) return unauthorized();
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}

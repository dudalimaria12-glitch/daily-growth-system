import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSupabaseEnv } from "./env";

/** Cliente Supabase para Server Components, Server Actions e Route Handlers. */
export async function createClient() {
  // cookies() primeiro: marca a rota como dinâmica (renderizada a cada pedido).
  const cookieStore = await cookies();
  const env = getSupabaseEnv();
  if (!env) redirect("/configurar");

  return createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Chamado de um Server Component: o proxy já renova a sessão.
        }
      },
    },
  });
}

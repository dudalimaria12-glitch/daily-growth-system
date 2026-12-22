import "server-only";
import { headers } from "next/headers";

/** Endereço público do site (https://...), igual ao usado no login. */
export async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const proto = h.get("x-forwarded-proto") ?? (isLocal ? "http" : "https");
  return process.env.NEXT_PUBLIC_SITE_URL?.trim() || `${proto}://${host}`;
}

export async function googleRedirectUri() {
  return `${await siteOrigin()}/integracoes/google/callback`;
}

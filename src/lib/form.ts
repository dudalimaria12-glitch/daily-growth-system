/** Leitura segura de campos de formulário. */
export function str(fd: FormData, name: string, max = 5000): string | null {
  const v = fd.get(name);
  if (typeof v !== "string") return null;
  const t = v.trim().slice(0, max);
  return t ? t : null;
}

export function required(fd: FormData, name: string, max = 500): string {
  const v = str(fd, name, max);
  if (!v) throw new Error(`Preencha o campo "${name}".`);
  return v;
}

export function int(fd: FormData, name: string): number | null {
  const v = str(fd, name, 20);
  if (v === null) return null;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

/** Valor em reais: aceita "1.234,56", "1234.56" e "1234,5". */
export function money(fd: FormData, name: string): number | null {
  let v = str(fd, name, 30);
  if (v === null) return null;
  v = v.replace(/[R$\s]/g, "");
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

export function date(fd: FormData, name: string): string | null {
  const v = str(fd, name, 10);
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}

export function time(fd: FormData, name: string): string | null {
  const v = str(fd, name, 5);
  return v && /^\d{2}:\d{2}$/.test(v) ? v : null;
}

export function bool(fd: FormData, name: string) {
  const v = fd.get(name);
  return v === "on" || v === "true" || v === "1";
}

export function oneOf<T extends string>(fd: FormData, name: string, options: readonly T[]): T | null {
  const v = str(fd, name, 50);
  return v && (options as readonly string[]).includes(v) ? (v as T) : null;
}

export function uuid(fd: FormData, name: string): string | null {
  const v = str(fd, name, 40);
  return v && /^[0-9a-f-]{36}$/i.test(v) ? v : null;
}

export function safePath(fd: FormData, name = "back"): string | null {
  const v = str(fd, name, 300);
  return v && v.startsWith("/") && !v.startsWith("//") ? v : null;
}

export function formatMoney(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

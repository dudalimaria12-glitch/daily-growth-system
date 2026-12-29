import "server-only";
import { requireUser } from "@/lib/auth";
import { REGIMES, type RegimeId } from "./tax";

/** Perfil financeiro guardado nos metadados da conta (não precisa de tabela). */
export type FinanceProfile = {
  regime: RegimeId;
  dependentes: number;
  iss: number;
  issFixoPf: number;
  contador: number;
  livroCaixa: number;
  reservaAtual: number;
  reservaMeses: number;
  /** Categorias de receita que contam como trabalho médico (base dos impostos). */
  categoriasTrabalho: string[];
};

export const WORK_CATEGORIES = ["Plantão", "Consultas", "Procedimentos", "Honorários", "Pró-labore"];

export const DEFAULT_PROFILE: FinanceProfile = {
  regime: "pf",
  dependentes: 0,
  iss: 0.03,
  issFixoPf: 0,
  contador: 350,
  livroCaixa: 0,
  reservaAtual: 0,
  reservaMeses: 6,
  categoriasTrabalho: WORK_CATEGORIES,
};

const num = (v: unknown, d: number, min = 0, max = 1e9) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};

export async function getFinanceProfile(): Promise<FinanceProfile> {
  const user = await requireUser();
  return parseFinanceProfile(user.metadata.finance_profile);
}

/** Confere o perfil salvo e completa o que falta com o padrão. */
export function parseFinanceProfile(saved: unknown): FinanceProfile {
  const raw = (saved ?? {}) as Record<string, unknown>;
  const d = DEFAULT_PROFILE;
  return {
    regime: typeof raw.regime === "string" && raw.regime in REGIMES ? (raw.regime as RegimeId) : d.regime,
    dependentes: num(raw.dependentes, d.dependentes, 0, 10),
    iss: num(raw.iss, d.iss, 0, 0.05),
    issFixoPf: num(raw.issFixoPf, d.issFixoPf),
    contador: num(raw.contador, d.contador),
    livroCaixa: num(raw.livroCaixa, d.livroCaixa),
    reservaAtual: num(raw.reservaAtual, d.reservaAtual),
    reservaMeses: num(raw.reservaMeses, d.reservaMeses, 1, 24),
    categoriasTrabalho: Array.isArray(raw.categoriasTrabalho)
      ? (raw.categoriasTrabalho as unknown[]).filter((c): c is string => typeof c === "string").slice(0, 20)
      : d.categoriasTrabalho,
  };
}

/**
 * Motor de estimativa de impostos para uma médica em início de carreira.
 *
 * Valores de 2026 (atualize em janeiro de cada ano):
 * - IRPF: tabela mensal vigente desde maio/2025 + redução da Lei 15.270/2025
 *   (isenção efetiva até R$ 5.000 e redução decrescente até R$ 7.350).
 * - INSS: salário mínimo R$ 1.621,00 e teto R$ 8.475,55.
 * - Simples Nacional: Anexos III e V (LC 123/2006), com fator R.
 * - Lucro Presumido para serviços médicos: presunção de 32% para IRPJ e CSLL.
 *
 * Tudo aqui é estimativa educativa e mensal. Não substitui a contadora.
 */

export const TAX_YEAR = 2026;

export const PARAMS = {
  salarioMinimo: 1621,
  tetoInss: 8475.55,
  dependente: 189.59,
  descontoSimplificado: 607.2,
  irpf: [
    { ate: 2428.8, aliquota: 0, deduzir: 0 },
    { ate: 2826.65, aliquota: 0.075, deduzir: 182.16 },
    { ate: 3751.05, aliquota: 0.15, deduzir: 394.16 },
    { ate: 4664.68, aliquota: 0.225, deduzir: 675.49 },
    { ate: Infinity, aliquota: 0.275, deduzir: 908.73 },
  ],
  reducao: { isencaoAte: 5000, reducaoMax: 312.89, faixaAte: 7350, a: 978.62, b: 0.133145 },
  simples: {
    III: [
      { ate: 180000, aliquota: 0.06, deduzir: 0 },
      { ate: 360000, aliquota: 0.112, deduzir: 9360 },
      { ate: 720000, aliquota: 0.135, deduzir: 17640 },
      { ate: 1800000, aliquota: 0.16, deduzir: 35640 },
      { ate: 3600000, aliquota: 0.21, deduzir: 125640 },
    ],
    V: [
      { ate: 180000, aliquota: 0.155, deduzir: 0 },
      { ate: 360000, aliquota: 0.18, deduzir: 4500 },
      { ate: 720000, aliquota: 0.195, deduzir: 9900 },
      { ate: 1800000, aliquota: 0.205, deduzir: 17100 },
      { ate: 3600000, aliquota: 0.23, deduzir: 62100 },
    ],
  },
  presumido: { irpj: 0.048, csll: 0.0288, pis: 0.0065, cofins: 0.03, adicionalIrpjAcima: 20000 },
} as const;

const round = (n: number) => Math.round(n * 100) / 100;

/** IR mensal pela tabela progressiva, já com a redução de 2026. */
export function irpfMensal(base: number, rendimentoBruto: number) {
  const faixa = PARAMS.irpf.find((f) => base <= f.ate) ?? PARAMS.irpf[PARAMS.irpf.length - 1];
  const imposto = Math.max(0, base * faixa.aliquota - faixa.deduzir);
  const r = PARAMS.reducao;
  let reducao = 0;
  if (rendimentoBruto <= r.isencaoAte) reducao = Math.min(r.reducaoMax, imposto);
  else if (rendimentoBruto <= r.faixaAte) reducao = Math.max(0, r.a - r.b * rendimentoBruto);
  return round(Math.max(0, imposto - reducao));
}

/** Base do IR: usa o maior entre deduções legais e o desconto simplificado. */
function baseIr(bruto: number, deducoesLegais: number) {
  return Math.max(0, bruto - Math.max(deducoesLegais, PARAMS.descontoSimplificado));
}

/** INSS de contribuinte individual (20% entre o mínimo e o teto). */
export function inssAutonoma(bruto: number) {
  if (bruto <= 0) return 0;
  return round(0.2 * Math.min(Math.max(bruto, PARAMS.salarioMinimo), PARAMS.tetoInss));
}

/** INSS retido de sócia sobre o pró-labore (11% até o teto). */
export function inssProLabore(proLabore: number) {
  return round(0.11 * Math.min(proLabore, PARAMS.tetoInss));
}

export function aliquotaSimples(rbt12: number, anexo: "III" | "V") {
  const tabela = PARAMS.simples[anexo];
  const faixa = tabela.find((f) => rbt12 <= f.ate) ?? tabela[tabela.length - 1];
  if (rbt12 <= 0) return tabela[0].aliquota;
  return Math.max(0, (rbt12 * faixa.aliquota - faixa.deduzir) / rbt12);
}

export type TaxInput = {
  /** Receita mensal com atendimentos/plantões (bruto). */
  bruto: number;
  /** Despesas do consultório dedutíveis no livro-caixa (CRM, aluguel de sala, cursos…). */
  livroCaixa: number;
  dependentes: number;
  /** ISS da PJ no Lucro Presumido (fração, ex.: 0,03). */
  iss: number;
  /** ISS fixo mensal da autônoma (muitas prefeituras cobram valor fixo anual). */
  issFixoPf: number;
  /** Mensalidade da contabilidade de uma PJ. */
  contador: number;
};

export type TaxItem = { label: string; value: number };
export type RegimeResult = {
  id: RegimeId;
  nome: string;
  resumo: string;
  itens: TaxItem[];
  total: number;
  liquido: number;
  aliquotaEfetiva: number;
  aplicavel: boolean;
  nota?: string;
};

export const REGIMES = {
  pf: "Pessoa física (autônoma)",
  simples_iii: "PJ no Simples (Anexo III, fator R)",
  simples_v: "PJ no Simples (Anexo V)",
  presumido: "PJ no Lucro Presumido",
} as const;
export type RegimeId = keyof typeof REGIMES;

function finish(id: RegimeId, resumo: string, itens: TaxItem[], bruto: number, extra?: Partial<RegimeResult>): RegimeResult {
  const clean = itens.filter((i) => i.value > 0).map((i) => ({ ...i, value: round(i.value) }));
  const total = round(clean.reduce((s, i) => s + i.value, 0));
  return {
    id,
    nome: REGIMES[id],
    resumo,
    itens: clean,
    total,
    liquido: round(bruto - total),
    aliquotaEfetiva: bruto > 0 ? total / bruto : 0,
    aplicavel: true,
    ...extra,
  };
}

/** Compara o custo mensal de impostos em cada regime para a mesma receita. */
export function compareRegimes(input: TaxInput): RegimeResult[] {
  const { bruto, livroCaixa, dependentes, iss, issFixoPf, contador } = input;
  const dep = dependentes * PARAMS.dependente;
  const rbt12 = bruto * 12;

  // Pessoa física: INSS 20% + IR (carnê-leão ou retido pela fonte) com livro-caixa.
  const inssPf = inssAutonoma(bruto);
  const irPf = irpfMensal(Math.max(0, bruto - inssPf - Math.max(livroCaixa + dep, PARAMS.descontoSimplificado)), bruto);
  const pf = finish(
    "pf",
    "Recebe no CPF. Paga INSS como contribuinte individual e IR pela tabela progressiva, abatendo o livro-caixa.",
    [
      { label: "INSS (20%)", value: inssPf },
      { label: "IR (carnê-leão / retido)", value: irPf },
      { label: "ISS autônoma", value: issFixoPf },
    ],
    bruto,
  );

  // Simples Anexo III: pró-labore de 28% da receita para atingir o fator R.
  const proLaboreR = Math.max(PARAMS.salarioMinimo, bruto * 0.28);
  const inssR = inssProLabore(proLaboreR);
  const irR = irpfMensal(baseIr(proLaboreR, inssR + dep), proLaboreR);
  const aliqIII = aliquotaSimples(rbt12, "III");
  const simplesIII = finish(
    "simples_iii",
    `Pró-labore de 28% da receita (${fmt(proLaboreR)}) garante o fator R e a alíquota do Anexo III. O resto sai como lucro isento.`,
    [
      { label: `DAS (${pct(aliqIII)})`, value: bruto * aliqIII },
      { label: "INSS do pró-labore (11%)", value: inssR },
      { label: "IR do pró-labore", value: irR },
      { label: "Contabilidade", value: contador },
    ],
    bruto,
    { aplicavel: rbt12 <= 4800000 },
  );

  // Simples Anexo V: pró-labore mínimo.
  const proLaboreV = PARAMS.salarioMinimo;
  const inssV = inssProLabore(proLaboreV);
  const aliqV = aliquotaSimples(rbt12, "V");
  const simplesV = finish(
    "simples_v",
    "Sem fator R: pró-labore de um salário mínimo, mas a alíquota do DAS começa em 15,5%.",
    [
      { label: `DAS (${pct(aliqV)})`, value: bruto * aliqV },
      { label: "INSS do pró-labore (11%)", value: inssV },
      { label: "Contabilidade", value: contador },
    ],
    bruto,
  );

  // Lucro Presumido: presunção de 32% (serviços médicos sem equiparação hospitalar).
  const p = PARAMS.presumido;
  const lucroPresumido = bruto * 0.32;
  const adicional = Math.max(0, lucroPresumido - p.adicionalIrpjAcima) * 0.1;
  const proLaboreP = PARAMS.salarioMinimo;
  const presumido = finish(
    "presumido",
    `IRPJ, CSLL, PIS e COFINS somam 11,33% da receita, mais o ISS do município (${pct(iss)}). Pró-labore de um salário mínimo.`,
    [
      { label: "IRPJ + adicional", value: bruto * p.irpj + adicional },
      { label: "CSLL", value: bruto * p.csll },
      { label: "PIS + COFINS", value: bruto * (p.pis + p.cofins) },
      { label: `ISS (${pct(iss)})`, value: bruto * iss },
      { label: "INSS patronal (20%) + 11% do pró-labore", value: proLaboreP * 0.31 },
      { label: "Contabilidade", value: contador },
    ],
    bruto,
  );

  return [pf, simplesIII, simplesV, presumido];
}

/** Receita mensal a partir da qual abrir PJ (Simples III) passa a compensar. */
export function breakEvenPj(base: Omit<TaxInput, "bruto">) {
  for (let bruto = 1000; bruto <= 60000; bruto += 250) {
    const [pf, iii] = compareRegimes({ ...base, bruto });
    if (iii.total < pf.total) return bruto;
  }
  return null;
}

export function fmt(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}
export function pct(n: number, digits = 1) {
  return `${(n * 100).toLocaleString("pt-BR", { maximumFractionDigits: digits })}%`;
}

/** Agenda de obrigações (datas usuais; feriados podem adiar). */
export const OBLIGATIONS: { quando: string; oque: string; para: RegimeId[] }[] = [
  { quando: "Dia 15 de cada mês", oque: "INSS de contribuinte individual (GPS), referente ao mês anterior.", para: ["pf"] },
  { quando: "Dia 20 de cada mês", oque: "DAS do Simples Nacional e INSS do pró-labore (via DCTFWeb).", para: ["simples_iii", "simples_v"] },
  { quando: "Último dia útil do mês seguinte", oque: "DARF do carnê-leão, para o que recebeu de pessoas físicas ou do exterior.", para: ["pf"] },
  { quando: "Dia 25 de cada mês", oque: "PIS e COFINS do Lucro Presumido.", para: ["presumido"] },
  { quando: "Fim de abril, julho, outubro e janeiro", oque: "IRPJ e CSLL trimestrais do Lucro Presumido.", para: ["presumido"] },
  { quando: "Março", oque: "DEFIS (declaração anual do Simples) e anuidade do CRM.", para: ["simples_iii", "simples_v"] },
  { quando: "Março a maio", oque: "Declaração anual do Imposto de Renda (IRPF), com informe de rendimentos e livro-caixa.", para: ["pf", "simples_iii", "simples_v", "presumido"] },
];

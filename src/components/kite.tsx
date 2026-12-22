/**
 * A vela do kite: a marca do Duda OS e o desenho do Top 3.
 * Três gomos, um por prioridade: contorno (por escolher), meio cheio
 * (escolhida) e cheio (feita).
 */

export type KitePanel = "vazio" | "escolhido" | "feito";

export const KITE_BOX = { w: 64, h: 38, tipL: [3, 35], tipR: [61, 35], apex: [32, 14.5] } as const;

/** Contorno de um gomo: arco de fora, volta pelo arco de dentro. */
function panelPath(from: number, to: number) {
  const steps = 14;
  const pt = (deg: number, inner: boolean) => {
    const t = (deg * Math.PI) / 180;
    const thick = inner ? 11.5 * Math.sin(t) ** 0.8 : 0;
    const x = 32 - (29 - thick * 0.55) * Math.cos(t);
    const y = 35 - (32 - thick) * Math.sin(t);
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  };
  const at = (i: number) => from + ((to - from) * i) / steps;
  const outer = Array.from({ length: steps + 1 }, (_, i) => pt(at(i), false));
  const inner = Array.from({ length: steps + 1 }, (_, i) => pt(at(steps - i), true));
  return `M${outer.join("L")}L${inner.join("L")}Z`;
}

const PANELS = [panelPath(0, 57.5), panelPath(62.5, 117.5), panelPath(122.5, 180)];

const LINE_FILL = { vazio: 0, escolhido: 0.36, feito: 1 } as const;
const FLAT_FILL = { vazio: 0.24, escolhido: 0.52, feito: 1 } as const;

/** Os três gomos, para usar dentro de um SVG maior. */
export function KiteSail({
  panels,
  backing,
  flat = false,
}: {
  panels: readonly KitePanel[];
  /** Cor atrás da vela, para cobrir o que passa por baixo. */
  backing?: string;
  /** Sem contorno: o estado vai só no preenchimento (tamanhos pequenos). */
  flat?: boolean;
}) {
  return (
    <g fill="currentColor" stroke={flat ? "none" : "currentColor"} strokeWidth={1.2} strokeLinejoin="round">
      {backing && <path d={PANELS.join("")} fill={backing} stroke={backing} strokeWidth={3} />}
      {PANELS.map((d, i) => {
        const state = panels[i] ?? "vazio";
        return (
          <path
            key={d}
            d={d}
            className="kite-panel"
            fillOpacity={(flat ? FLAT_FILL : LINE_FILL)[state]}
            strokeDasharray={!flat && state === "vazio" ? "2.4 2" : undefined}
          />
        );
      })}
    </g>
  );
}

const FULL: readonly KitePanel[] = ["feito", "feito", "feito"];

export function Kite({
  panels = FULL,
  lines = false,
  flat = false,
  label,
  className = "",
}: {
  panels?: readonly KitePanel[];
  lines?: boolean;
  flat?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox={lines ? "0 0 64 92" : "0 0 64 38"}
      className={className}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {lines && (
        <path d="M3 35L30 88M61 35L34 88M27 88H37" fill="none" stroke="currentColor" strokeWidth={0.9} strokeLinecap="round" opacity={0.7} />
      )}
      <KiteSail panels={panels} flat={flat} />
    </svg>
  );
}

/** Marca: a vela inclinada pelo vento + o nome. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Kite className="w-8 -rotate-12 text-kite-air" />
      <span className="font-display text-xl font-extrabold tracking-tight whitespace-nowrap">Duda OS</span>
    </span>
  );
}

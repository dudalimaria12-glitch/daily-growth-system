"use client";

import { useEffect, useState } from "react";
import { KITE_BOX, KiteSail, type KitePanel } from "./kite";

export type ArcEvent = { id: string; title: string; start: number; end: number; done: boolean };

const C = { x: 220, y: 204, r: 164 };
const START = 6;
const END = 24;
const HOURS = [6, 9, 12, 15, 18, 21, 24];

/** Ponto do arco para uma hora decimal: 6h na esquerda, meia-noite na direita. */
function point(hour: number, r = C.r) {
  const h = Math.min(END, Math.max(START, hour));
  const deg = 180 - ((h - START) / (END - START)) * 180;
  const rad = (deg * Math.PI) / 180;
  return { x: C.x + r * Math.cos(rad), y: C.y - r * Math.sin(rad), deg };
}

const f = (n: number) => n.toFixed(1);

function arc(from: number, to: number) {
  const a = point(from);
  const b = point(to);
  return `M${f(a.x)} ${f(a.y)}A${C.r} ${C.r} 0 0 1 ${f(b.x)} ${f(b.y)}`;
}

function clock(hour: number) {
  const min = Math.round(hour * 60);
  return `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

function nowInFortaleza() {
  const [h, m] = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Fortaleza",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date())
    .split(":")
    .map(Number);
  return h + m / 60;
}

/**
 * O dia como janela de vento: das 6h à meia-noite. Compromissos são trechos
 * amarelos, o ponto branco é a hora de agora e a vela, que é o Top 3, voa
 * logo acima dele.
 */
export function DayArc({ now: initialNow, events, panels }: { now: number; events: ArcEvent[]; panels: readonly KitePanel[] }) {
  const [now, setNow] = useState(initialNow);
  useEffect(() => {
    const tick = () => setNow(nowInFortaleza());
    const id = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  // Concluir uma prioridade é a rajada: a vela puxa uma vez, presa à barra, e volta.
  const done = panels.filter((s) => s === "feito").length;
  const [seen, setSeen] = useState(done);
  const [gust, setGust] = useState(false);
  if (done !== seen) {
    setSeen(done);
    if (done > seen) setGust(true);
  }

  // A vela voa logo acima da linha do dia, para não cobrir o agora nem o que vem
  // a seguir. Ela não encosta no horizonte: de madrugada descansa na ponta.
  const here = Math.min(END - 0.7, Math.max(START + 0.7, now));
  const p = point(here, C.r + 33);
  const at = Math.min(END, Math.max(START, now));
  const mark = point(at);
  const turn = 90 - p.deg;
  const scale = 1.75;
  const tip = ([x, y]: readonly [number, number]) => {
    const rad = (turn * Math.PI) / 180;
    const dx = (x - KITE_BOX.apex[0]) * scale;
    const dy = (y - KITE_BOX.apex[1]) * scale;
    return `${f(p.x + dx * Math.cos(rad) - dy * Math.sin(rad))} ${f(p.y + dx * Math.sin(rad) + dy * Math.cos(rad))}`;
  };

  const pending = events.filter((e) => !e.done && e.end > now).sort((a, b) => a.start - b.start);
  const next = pending[0];
  const status = next
    ? next.start <= now
      ? `${next.title}, até ${clock(next.end)}`
      : `${next.title}, às ${clock(next.start)}`
    : events.length
      ? "Sem mais compromissos hoje"
      : "Sem compromissos com hora marcada";
  const picked = panels.filter((s) => s !== "vazio").length;
  const label = `Linha do dia, das 6h à meia-noite. Agora são ${clock(now)}. ${events.length} compromisso${events.length === 1 ? "" : "s"}. Top 3: ${picked} escolhida${picked === 1 ? "" : "s"}, ${done} feita${done === 1 ? "" : "s"}.`;

  return (
    <figure className="min-w-0">
      <svg viewBox="0 -18 440 268" role="img" aria-label={label} className="mx-auto block w-full max-w-lg overflow-visible">
        {/* O céu da janela de vento. */}
        <path d={`${arc(START, END)}Z`} fill="var(--sea-2)" />
        <path d="M4 204H436" stroke="var(--on-sea-muted)" strokeWidth={1.5} strokeLinecap="round" opacity={0.5} />

        <path d={arc(START, END)} fill="none" stroke="var(--on-sea-muted)" strokeWidth={2} strokeDasharray="0.1 7" strokeLinecap="round" />
        {at > START && <path d={arc(START, at)} fill="none" stroke="var(--on-sea)" strokeWidth={3} strokeLinecap="round" />}

        {events.map((e) => {
          const past = e.done || e.end <= now;
          return (
            <path
              key={e.id}
              d={arc(e.start, Math.max(e.end, e.start + 0.35))}
              fill="none"
              stroke={past ? "var(--on-sea-muted)" : "var(--sun)"}
              strokeWidth={past ? 8 : 12}
            >
              <title>{`${e.title}, ${clock(e.start)} às ${clock(e.end)}`}</title>
            </path>
          );
        })}

        <circle cx={f(mark.x)} cy={f(mark.y)} r={7} fill="var(--on-sea)" stroke="var(--sea-2)" strokeWidth={3} />

        <g className={gust ? "kite-gust" : undefined} onAnimationEnd={() => setGust(false)}>
          <path
            d={`M${tip(KITE_BOX.tipL)}L214 236M${tip(KITE_BOX.tipR)}L226 236`}
            stroke="var(--on-sea-muted)"
            strokeWidth={1.25}
            opacity={0.85}
          />
          <g
            transform={`translate(${f(p.x)} ${f(p.y)}) rotate(${f(turn)}) scale(${scale}) translate(${-KITE_BOX.apex[0]} ${-KITE_BOX.apex[1]})`}
            className="text-kite-air"
          >
            <KiteSail panels={panels} backing="var(--sea)" />
          </g>
        </g>
        {/* As horas vêm depois das linhas da vela, com um recorte da cor do céu. */}
        {HOURS.map((h) => {
          const t = point(h, C.r - 26);
          return (
            <text
              key={h}
              x={f(t.x)}
              y={f(h === START || h === END ? C.y - 10 : t.y + 6)}
              textAnchor="middle"
              stroke="var(--sea-2)"
              strokeWidth={7}
              strokeLinejoin="round"
              paintOrder="stroke"
              className="fill-on-sea-muted text-[16px] font-medium"
            >
              {h === 24 ? "0h" : `${h}h`}
            </text>
          );
        })}

        <path d="M205 236H235" stroke="var(--on-sea)" strokeWidth={6} strokeLinecap="round" />
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-baseline justify-center gap-x-2 text-center text-sm text-on-sea-muted">
        <strong className="text-base font-bold text-on-sea tabular-nums">{clock(now)}</strong>
        <span className="min-w-0 break-words">{status}</span>
      </figcaption>
    </figure>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Keyboard, Loader2, Mic, Square, X } from "lucide-react";
import { btnKiteCls, btnSeaCls, inputCls } from "@/components/ui";

type Phase = "idle" | "recording" | "sending";

const MAX_SECONDS = 15 * 60;

function pickMime() {
  if (typeof MediaRecorder === "undefined") return null;
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return "";
}

function clock(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export type RecorderCopy = {
  /** Rota da página (ex.: "/ideias"); o áudio vai para `${base}/gravar`. */
  base: string;
  one: string;
  many: string;
  idleTitle: string;
  idleHint: string;
  record: string;
  placeholder: string;
  fileName: string;
};

const IDEAS_COPY: RecorderCopy = {
  base: "/ideias",
  one: "1 ideia organizada",
  many: "ideias organizadas",
  idleTitle: "Toque e fale suas ideias",
  idleHint: "Pode misturar tudo: eu separo, dou título e organizo por área.",
  record: "Gravar ideia",
  placeholder: "Escreva solto, do jeito que vier. Eu separo e organizo.",
  fileName: "ideia",
};

/** Botão grande de gravar: fala, para, e a IA transcreve e organiza (ideias, afazeres…). */
export function IdeaRecorder({ autoStart = false, copy = IDEAS_COPY }: { autoStart?: boolean; copy?: RecorderCopy }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ ok: boolean; msg: string; transcript?: string } | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const raf = useRef<number | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);
  const cancelled = useRef(false);

  function cleanup() {
    if (timer.current) clearInterval(timer.current);
    if (raf.current) cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    audioCtx.current?.close().catch(() => {});
    timer.current = raf.current = null;
    stream.current = null;
    audioCtx.current = null;
    setLevel(0);
  }

  useEffect(() => cleanup, []);

  async function send(body: FormData) {
    setPhase("sending");
    setResult(null);
    try {
      const res = await fetch(`${copy.base}/gravar`, { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { error?: string; count?: number; organized?: boolean; transcript?: string };
      if (!res.ok) throw new Error(data.error ?? "Algo deu errado. Tente de novo.");
      const n = data.count ?? 0;
      setResult({
        ok: true,
        msg: data.organized
          ? n === 1
            ? `Pronto! ${copy.one}.`
            : `Pronto! ${n} ${copy.many}.`
          : "Guardei o que você disse. A organização automática falhou desta vez, mas dá para editar abaixo.",
        transcript: data.transcript,
      });
      setText("");
      setTyping(false);
      router.refresh();
    } catch (e) {
      setResult({ ok: false, msg: e instanceof Error ? e.message : "Algo deu errado." });
    } finally {
      setPhase("idle");
    }
  }

  async function start() {
    setResult(null);
    const mime = pickMime();
    if (mime === null || !navigator.mediaDevices?.getUserMedia) {
      setResult({ ok: false, msg: "Este navegador não grava áudio. Use o modo de digitar." });
      setTyping(true);
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      setResult({ ok: false, msg: "Preciso da permissão do microfone. Libere nas configurações do navegador e tente de novo." });
      return;
    }
    const r = new MediaRecorder(stream.current, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 32000 });
    chunks.current = [];
    cancelled.current = false;
    r.ondataavailable = (e) => e.data.size > 0 && chunks.current.push(e.data);
    r.onstop = () => {
      cleanup();
      if (cancelled.current) {
        setPhase("idle");
        return;
      }
      const type = r.mimeType || mime || "audio/webm";
      const blob = new Blob(chunks.current, { type });
      const fd = new FormData();
      fd.append("audio", blob, `${copy.fileName}.${type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm"}`);
      void send(fd);
    };
    r.start(1000);
    rec.current = r;
    setSeconds(0);
    setPhase("recording");
    const t0 = Date.now();
    timer.current = setInterval(() => {
      const s = Math.floor((Date.now() - t0) / 1000);
      setSeconds(s);
      if (s >= MAX_SECONDS) stop();
    }, 250);

    // Medidor de volume, para ela ver que está captando.
    try {
      const ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      ctx.createMediaStreamSource(stream.current).connect(an);
      audioCtx.current = ctx;
      const buf = new Uint8Array(an.frequencyBinCount);
      const tick = () => {
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += (v - 128) ** 2;
        setLevel(Math.min(1, Math.sqrt(sum / buf.length) / 40));
        raf.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      /* sem medidor, sem problema */
    }
  }

  function stop() {
    if (rec.current && rec.current.state !== "inactive") rec.current.stop();
  }

  function cancel() {
    cancelled.current = true;
    stop();
  }

  // Atalho do celular (?gravar=1): já abre gravando.
  useEffect(() => {
    if (!autoStart) return;
    const t = setTimeout(() => {
      router.replace(copy.base, { scroll: false });
      void start();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const recording = phase === "recording";
  const sending = phase === "sending";

  return (
    <section className="on-sea @container grid min-w-0 gap-4 rounded-3xl bg-sea p-5 text-on-sea sm:p-6">
      {typing ? (
        <form
          className="grid w-full gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData();
            fd.append("text", text);
            void send(fd);
          }}
        >
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            required
            autoFocus
            placeholder={copy.placeholder}
            className={inputCls}
            aria-label={copy.idleTitle}
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={sending || !text.trim()} className={btnKiteCls}>
              {sending ? "Organizando…" : "Organizar"}
            </button>
            <button type="button" onClick={() => setTyping(false)} disabled={sending} className={btnSeaCls}>
              <Mic size={16} aria-hidden /> Voltar a gravar
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col items-center gap-4 text-center @xl:flex-row @xl:gap-6 @xl:text-left">
          <div className="relative grid size-24 shrink-0 place-items-center">
            {recording && (
              <span
                aria-hidden
                className="absolute inset-0 rounded-full bg-kite-air/25 transition-transform duration-100"
                style={{ transform: `scale(${1 + level * 0.3})` }}
              />
            )}
            <button
              type="button"
              onClick={recording ? stop : start}
              disabled={sending}
              aria-label={recording ? "Parar e organizar" : copy.record}
              className={[
                "relative grid size-20 cursor-pointer place-items-center rounded-full transition-[background-color,scale] active:scale-95 disabled:cursor-wait",
                recording ? "bg-on-sea text-[#05403e]" : "bg-kite-air text-on-kite-air hover:bg-kite-air-strong",
              ].join(" ")}
            >
              {sending ? (
                <Loader2 size={34} className="animate-spin" aria-hidden />
              ) : recording ? (
                <Square size={28} fill="currentColor" aria-hidden />
              ) : (
                <Mic size={36} aria-hidden />
              )}
            </button>
          </div>
          <div className="min-w-0 @xl:flex-1" aria-live="polite">
            {recording ? (
              <>
                <p className="text-3xl font-extrabold tracking-tight tabular-nums">{clock(seconds)}</p>
                <p className="mt-1 text-sm text-on-sea-muted">Pode falar à vontade. Toque no quadrado quando terminar.</p>
              </>
            ) : (
              <>
                <h2 className="text-xl leading-snug font-bold tracking-tight text-balance">{sending ? "Ouvindo e organizando…" : copy.idleTitle}</h2>
                <p className="mt-1 max-w-[52ch] text-sm text-pretty text-on-sea-muted @xl:text-item">{sending ? "Leva alguns segundos." : copy.idleHint}</p>
              </>
            )}
          </div>
          {recording ? (
            <button type="button" onClick={cancel} className={btnSeaCls}>
              <X size={16} aria-hidden /> Descartar
            </button>
          ) : (
            <button type="button" onClick={() => setTyping(true)} disabled={sending} className={btnSeaCls}>
              <Keyboard size={16} aria-hidden /> Prefiro digitar
            </button>
          )}
        </div>
      )}

      {result && (
        <div role="status" className={`off-sea w-full rounded-2xl px-4 py-3 text-sm ${result.ok ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"}`}>
          <p className="font-semibold">{result.msg}</p>
          {result.transcript && (
            <details className="mt-1 text-fg">
              <summary className="flex min-h-10 cursor-pointer items-center text-sm font-semibold">Ver o que eu ouvi</summary>
              <p className="mt-1 whitespace-pre-wrap">{result.transcript}</p>
            </details>
          )}
        </div>
      )}
    </section>
  );
}

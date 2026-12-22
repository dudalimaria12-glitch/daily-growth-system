import Link from "next/link";
import { Kite } from "@/components/kite";

export default function NotFound() {
  return (
    <main className="on-sea flex min-h-dvh flex-col items-center justify-center bg-sea px-6 text-center text-on-sea">
      <Kite panels={[]} lines className="mb-8 w-28 text-kite-air" />
      <h1 className="font-display max-w-full text-3xl font-extrabold tracking-tight text-balance break-words">Página não encontrada</h1>
      <p className="mt-2 max-w-xs text-pretty text-on-sea-muted">O endereço mudou ou o item foi apagado.</p>
      <Link href="/hoje" className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-kite-air px-5 font-bold text-on-kite-air">
        Voltar para Hoje
      </Link>
    </main>
  );
}

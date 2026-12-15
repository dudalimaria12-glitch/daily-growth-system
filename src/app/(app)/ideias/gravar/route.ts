import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fallbackIdea, organize, transcribe, type OrganizedIdea } from "@/lib/ideas/ai";

/** Áudio de até ~25 MB (dá mais de 30 minutos na qualidade usada pelo gravador). */
const MAX_AUDIO = 25 * 1024 * 1024;

function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Recebe um áudio (campo "audio") ou um texto (campo "text"), transcreve,
 * organiza em ideias com a IA e grava na tabela "ideas".
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("Sua sessão expirou. Entre de novo.", 401);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("Não recebi o áudio. Tente de novo.");
  }

  const audio = form.get("audio");
  const typed = typeof form.get("text") === "string" ? String(form.get("text")).trim().slice(0, 20000) : "";
  const source = audio instanceof Blob && audio.size > 0 ? "voz" : "texto";

  let transcript = typed;
  if (source === "voz") {
    const blob = audio as Blob;
    if (blob.size > MAX_AUDIO) return fail("O áudio ficou grande demais. Grave em partes menores.");
    try {
      transcript = await transcribe(await blob.arrayBuffer());
    } catch (e) {
      console.error("transcribe", e);
      return fail("Não consegui transcrever o áudio agora. Tente de novo em instantes.", 502);
    }
    if (!transcript) return fail("Não ouvi nada no áudio. Fale mais perto do microfone e tente de novo.", 422);
  }
  if (!transcript) return fail("Fale ou escreva alguma coisa primeiro.");

  let ideas: OrganizedIdea[] = [];
  let organized = true;
  try {
    ideas = await organize(transcript);
  } catch (e) {
    console.error("organize", e);
  }
  if (ideas.length === 0) {
    organized = false;
    ideas = [fallbackIdea(transcript)];
  }

  const captureId = crypto.randomUUID();
  const { data, error } = await supabase
    .from("ideas")
    .insert(
      ideas.map((i) => ({
        user_id: auth.user.id,
        capture_id: captureId,
        source,
        title: i.title,
        summary: i.summary || null,
        kind: i.kind,
        category: i.category,
        tags: i.tags,
        next_step: i.next_step,
        transcript,
      })),
    )
    .select("id");
  if (error) {
    console.error("ideas insert", error);
    return fail(`Não consegui salvar: ${error.message}`, 500);
  }

  revalidatePath("/ideias");
  return NextResponse.json({ count: data?.length ?? 0, organized, transcript });
}

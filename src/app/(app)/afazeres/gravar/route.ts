import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { transcribe } from "@/lib/ideas/ai";
import { CATEGORY_TO_AREA_TEMPLATE } from "@/lib/ideas/options";
import { fallbackTask, organizeTasks, type OrganizedTask } from "@/lib/afazeres/ai";
import { localTimestamp, todayISO } from "@/lib/dates";

/** Áudio de até ~25 MB (dá mais de 30 minutos na qualidade usada pelo gravador). */
const MAX_AUDIO = 25 * 1024 * 1024;

function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Recebe um áudio (campo "audio") ou um texto (campo "text"), transcreve,
 * separa em afazeres com a IA e grava na tabela "tasks" — assim eles também
 * aparecem em Hoje, Semana e na área certa de Minha vida.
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
  const isVoice = audio instanceof Blob && audio.size > 0;

  let transcript = typed;
  if (isVoice) {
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

  const today = todayISO();
  let tasks: OrganizedTask[] = [];
  let organized = true;
  try {
    tasks = await organizeTasks(transcript, today);
  } catch (e) {
    console.error("organizeTasks", e);
  }
  if (tasks.length === 0) {
    organized = false;
    tasks = [fallbackTask(transcript)];
  }

  // Categoria → área de "Minha vida" (a primeira área com aquele modelo).
  const { data: areas } = await supabase
    .from("areas")
    .select("id, template")
    .is("deleted_at", null)
    .order("position");
  const areaByTemplate = new Map<string, string>();
  for (const a of (areas ?? []) as { id: string; template: string | null }[]) {
    if (a.template && !areaByTemplate.has(a.template)) areaByTemplate.set(a.template, a.id);
  }

  const { data, error } = await supabase
    .from("tasks")
    .insert(
      tasks.map((t, i) => {
        const template = CATEGORY_TO_AREA_TEMPLATE[t.category];
        return {
          user_id: auth.user.id,
          title: t.title,
          description: t.details,
          priority: t.priority,
          due_date: t.due_date,
          starts_at: t.due_date && t.time ? localTimestamp(t.due_date, t.time) : null,
          area_id: template ? (areaByTemplate.get(template) ?? null) : null,
          position: i,
        };
      }),
    )
    .select("id");
  if (error) {
    console.error("tasks insert", error);
    return fail(`Não consegui salvar: ${error.message}`, 500);
  }

  revalidatePath("/", "layout");
  return NextResponse.json({ count: data?.length ?? 0, organized, transcript });
}

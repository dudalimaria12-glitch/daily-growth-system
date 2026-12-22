import { cache } from "react";
import { Check, Trash2 } from "lucide-react";
import { createStudyLog, deleteStudyLog, finishReview } from "@/lib/actions/areas";
import { addDays, shortDate, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { STUDY_KIND } from "@/lib/options";
import { SubmitButton } from "../submit-button";
import { Badge, btnCls, Card, Empty, Extras, Field, iconBtnCls, inputCls, Options, Progress, Stat, Stats } from "../ui";

type Log = {
  id: string;
  subject: string;
  topic: string | null;
  kind: string;
  studied_on: string;
  minutes: number | null;
  questions: number | null;
  correct: number | null;
  next_review_on: string | null;
  notes: string | null;
};

const SUBJECTS = [
  "Clínica Médica",
  "Cirurgia",
  "Pediatria",
  "Ginecologia e Obstetrícia",
  "Medicina Preventiva",
  "Cardiologia",
  "Infectologia",
  "Pneumologia",
  "Gastroenterologia",
  "Nefrologia",
  "Endocrinologia",
  "Neurologia",
  "Psiquiatria",
  "Emergência",
];

/** Uma busca por tela, dividida entre as revisões e o painel de estudos. */
const loadStudy = cache(async () => {
  const { supabase } = await getDb();
  const today = todayISO();
  const cols = "id, subject, topic, kind, studied_on, minutes, questions, correct, next_review_on, notes";
  const [logs, due] = await Promise.all([
    supabase
      .from("study_logs")
      .select(cols)
      .is("deleted_at", null)
      .gte("studied_on", addDays(today, -90))
      .order("studied_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("study_logs")
      .select(cols)
      .is("deleted_at", null)
      .not("next_review_on", "is", null)
      .lte("next_review_on", addDays(today, 3))
      .order("next_review_on"),
  ]);
  return { today, logs: (logs.data ?? []) as Log[], due: (due.data ?? []) as Log[] };
});

const score = (l: Log) => (l.questions ? `${l.correct ?? 0}/${l.questions}` : null);

/** Revisões espaçadas que vencem hoje ou nos próximos dias. */
export async function StudyReviews() {
  const { today, due } = await loadStudy();
  return (
    <Card title={due.length ? `Revisões para fazer (${due.length})` : "Revisões para fazer"}>
      {due.length === 0 ? (
        <Empty>Nenhuma revisão pendente nos próximos 3 dias.</Empty>
      ) : (
        <>
          <ul className="-my-1 divide-y divide-line">
            {due.map((l) => (
              <li key={l.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-item leading-snug font-medium">{l.topic ?? l.subject}</p>
                  <p className="mt-0.5 text-note text-muted">{l.subject} · {score(l) ? `${score(l)} em ${shortDate(l.studied_on)}` : `visto em ${shortDate(l.studied_on)}`}</p>
                </div>
                <Badge tone={l.next_review_on! < today ? "danger" : l.next_review_on === today ? "brand" : "muted"}>
                  {l.next_review_on === today ? "hoje" : shortDate(l.next_review_on)}
                </Badge>
                <form action={finishReview}>
                  <input type="hidden" name="id" value={l.id} />
                  <SubmitButton pendingText="" title="Revisão feita" className={`${iconBtnCls} text-brand! hover:bg-brand-soft!`}>
                    <Check size={18} strokeWidth={2.4} aria-hidden />
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-note text-pretty text-muted">
            Revisou? Marque aqui e registre as questões em “Registrar estudo”: a próxima revisão é agendada conforme o seu acerto.
          </p>
        </>
      )}
    </Card>
  );
}

/** Estudos para residência/ENAMED: questões, desempenho e temas frágeis. */
export async function StudyTool() {
  const { today, logs } = await loadStudy();

  // Desempenho por grande área e por tema.
  const bySubject = new Map<string, { q: number; c: number; min: number }>();
  const byTopic = new Map<string, { q: number; c: number }>();
  for (const l of logs) {
    const s = bySubject.get(l.subject) ?? { q: 0, c: 0, min: 0 };
    s.q += l.questions ?? 0;
    s.c += l.correct ?? 0;
    s.min += l.minutes ?? 0;
    bySubject.set(l.subject, s);
    if (l.topic && l.questions) {
      const key = `${l.subject} · ${l.topic}`;
      const t = byTopic.get(key) ?? { q: 0, c: 0 };
      t.q += l.questions;
      t.c += l.correct ?? 0;
      byTopic.set(key, t);
    }
  }
  const weak = [...byTopic.entries()]
    .filter(([, v]) => v.q >= 5 && v.c / v.q < 0.7)
    .sort((a, b) => a[1].c / a[1].q - b[1].c / b[1].q)
    .slice(0, 8);
  const weekStart = addDays(today, -6);
  const week = logs.filter((l) => l.studied_on >= weekStart);
  const weekQ = week.reduce((s, l) => s + (l.questions ?? 0), 0);
  const weekC = week.reduce((s, l) => s + (l.correct ?? 0), 0);
  const weekMin = week.reduce((s, l) => s + (l.minutes ?? 0), 0);

  return (
    <>
      <Stats cols="grid-cols-3! *:last:odd:col-span-1!">
        <Stat label="Questões" value={String(weekQ)} hint="em 7 dias" />
        <Stat label="Acertos" value={weekQ ? `${Math.round((weekC / weekQ) * 100)}%` : "0%"} hint={weekQ ? `${weekC} de ${weekQ}` : "sem questões"} />
        <Stat label="Tempo" value={`${Math.floor(weekMin / 60)}h${String(weekMin % 60).padStart(2, "0")}`} hint="em 7 dias" />
      </Stats>

      <Card title="Registrar estudo">
        <form action={createStudyLog} className="@container">
          <div className="grid gap-3 @lg:grid-cols-2">
            <Field label="Grande área / especialidade">
              <input name="subject" required list="study-subjects" className={inputCls} placeholder="Ex.: Clínica Médica" />
              <datalist id="study-subjects">
                {SUBJECTS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </Field>
            <Field label="Tema">
              <input name="topic" className={inputCls} placeholder="Ex.: Insuficiência cardíaca" />
            </Field>
            <div className="grid grid-cols-3 gap-3 @lg:col-span-2 @lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
              <Field label="Tipo" className="col-span-3 @lg:col-span-1">
                <select name="kind" className={inputCls} defaultValue="questoes">
                  <Options map={STUDY_KIND} />
                </select>
              </Field>
              <Field label="Questões">
                <input type="number" min={0} name="questions" className={inputCls} />
              </Field>
              <Field label="Acertos">
                <input type="number" min={0} name="correct" className={inputCls} />
              </Field>
              <Field label="Minutos">
                <input type="number" min={1} name="minutes" className={inputCls} />
              </Field>
            </div>
          </div>
          <div className="mt-1">
            <Extras label="Data, próxima revisão e anotações">
              <div className="grid gap-3 @lg:grid-cols-2">
                <Field label="Data">
                  <input type="date" name="studied_on" defaultValue={today} className={inputCls} />
                </Field>
                <Field label="Próxima revisão (vazio = automática)">
                  <input type="date" name="next_review_on" className={inputCls} />
                </Field>
                <Field label="O que errei / aprendi" className="@lg:col-span-2">
                  <textarea name="notes" rows={3} className={inputCls} />
                </Field>
              </div>
            </Extras>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <SubmitButton className={btnCls}>Registrar</SubmitButton>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" name="auto_review" defaultChecked className="size-4.5" /> Agendar revisão espaçada
            </label>
          </div>
        </form>
      </Card>

      <div className="@container">
        <div className="grid gap-4 @xl:grid-cols-2 xl:gap-5">
          <Card title="Desempenho por área" eyebrow="Últimos 90 dias">
            {bySubject.size === 0 ? (
              <Empty>Registre questões para ver o desempenho.</Empty>
            ) : (
              <ul className="grid gap-3">
                {[...bySubject.entries()]
                  .sort((a, b) => b[1].q - a[1].q)
                  .map(([s, v]) => (
                    <li key={s}>
                      <p className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                        <span className="font-medium">{s}</span>
                        <span className="shrink-0 text-note text-muted">{v.q > 0 ? `${v.q} questões` : `${v.min} min de aula`}</span>
                      </p>
                      {v.q > 0 && <Progress value={(v.c / v.q) * 100} />}
                    </li>
                  ))}
              </ul>
            )}
          </Card>
          <Card title="Temas frágeis" eyebrow="Menos de 70% de acerto">
            {weak.length === 0 ? (
              <Empty>Nenhum tema frágil com 5+ questões.</Empty>
            ) : (
              <ul className="-my-1 divide-y divide-line text-sm">
                {weak.map(([t, v]) => (
                  <li key={t} className="flex items-baseline justify-between gap-3 py-2.5">
                    <span className="min-w-0">{t}</span>
                    <span className="shrink-0 font-semibold text-danger">{Math.round((v.c / v.q) * 100)}%</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Card title="Últimos registros">
        {logs.length === 0 ? (
          <Empty>Nada registrado nos últimos 90 dias.</Empty>
        ) : (
          <ul className="-my-1 divide-y divide-line">
            {logs.slice(0, 15).map((l) => (
              <li key={l.id} className="flex items-center gap-2 py-1.5">
                <div className="min-w-0 flex-1 py-1">
                  <p className="text-item leading-snug font-medium">{l.topic ?? l.subject}</p>
                  <p className="mt-0.5 text-note text-muted">
                    {[STUDY_KIND[l.kind as keyof typeof STUDY_KIND], l.subject, shortDate(l.studied_on), score(l), l.minutes && `${l.minutes} min`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {l.notes && <p className="mt-1 max-w-[58ch] text-note whitespace-pre-wrap">{l.notes}</p>}
                </div>
                <form action={deleteStudyLog}>
                  <input type="hidden" name="id" value={l.id} />
                  <SubmitButton pendingText="" title="Apagar registro" className={iconBtnCls}>
                    <Trash2 size={15} aria-hidden />
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

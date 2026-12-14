import { Check, Trash2 } from "lucide-react";
import { createStudyLog, deleteStudyLog, finishReview } from "@/lib/actions/areas";
import { addDays, shortDate, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { STUDY_KIND } from "@/lib/options";
import { SubmitButton } from "../submit-button";
import { Badge, btnCls, Card, Empty, Field, iconBtnCls, inputCls, Options, Progress } from "../ui";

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

/** Estudos para residência/ENAMED: questões, revisões espaçadas e temas frágeis. */
export async function StudyTool() {
  const { supabase } = await getDb();
  const today = todayISO();
  const since = addDays(today, -90);
  const logs = ((
    await supabase
      .from("study_logs")
      .select("id, subject, topic, kind, studied_on, minutes, questions, correct, next_review_on, notes")
      .is("deleted_at", null)
      .gte("studied_on", since)
      .order("studied_on", { ascending: false })
      .order("created_at", { ascending: false })
  ).data ?? []) as Log[];
  const due = ((
    await supabase
      .from("study_logs")
      .select("id, subject, topic, kind, studied_on, minutes, questions, correct, next_review_on, notes")
      .is("deleted_at", null)
      .not("next_review_on", "is", null)
      .lte("next_review_on", addDays(today, 3))
      .order("next_review_on")
  ).data ?? []) as Log[];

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
    <div className="grid gap-4">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Questões (7 dias)" value={String(weekQ)} />
        <Stat label="Acertos (7 dias)" value={weekQ ? `${Math.round((weekC / weekQ) * 100)}%` : "—"} />
        <Stat label="Tempo (7 dias)" value={`${Math.floor(weekMin / 60)}h${String(weekMin % 60).padStart(2, "0")}`} />
      </div>

      <Card title="Registrar estudo">
        <form action={createStudyLog} className="grid gap-2 sm:grid-cols-2">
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
          <Field label="Tipo">
            <select name="kind" className={inputCls} defaultValue="questoes">
              <Options map={STUDY_KIND} />
            </select>
          </Field>
          <Field label="Data">
            <input type="date" name="studied_on" defaultValue={today} className={inputCls} />
          </Field>
          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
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
          <Field label="Próxima revisão (vazio = automática)">
            <input type="date" name="next_review_on" className={inputCls} />
          </Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" name="auto_review" defaultChecked /> Agendar revisão espaçada
          </label>
          <Field label="O que errei / aprendi" className="sm:col-span-2">
            <textarea name="notes" rows={2} className={inputCls} />
          </Field>
          <div className="sm:col-span-2">
            <SubmitButton className={btnCls}>Registrar</SubmitButton>
          </div>
        </form>
      </Card>

      <Card title={`Revisões para fazer (${due.length})`}>
        {due.length === 0 ? (
          <Empty>Nenhuma revisão pendente nos próximos 3 dias.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {due.map((l) => (
              <li key={l.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">{l.topic ?? l.subject}</p>
                  <p className="text-xs text-muted">
                    {l.subject} · estudado em {shortDate(l.studied_on)}
                    {l.questions ? ` · ${l.correct ?? 0}/${l.questions}` : ""}
                  </p>
                </div>
                <Badge tone={l.next_review_on! < today ? "danger" : l.next_review_on === today ? "brand" : "muted"}>
                  {l.next_review_on === today ? "hoje" : shortDate(l.next_review_on)}
                </Badge>
                <form action={finishReview}>
                  <input type="hidden" name="id" value={l.id} />
                  <SubmitButton pendingText="" title="Revisão feita" className={iconBtnCls}>
                    <Check size={16} aria-hidden />
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-muted">
          Ao marcar como feita, registre a revisão acima com as questões que fez: uma nova revisão é agendada conforme o seu acerto.
        </p>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="Desempenho por área (90 dias)">
          {bySubject.size === 0 ? (
            <Empty>Registre questões para ver o desempenho.</Empty>
          ) : (
            <ul className="grid gap-3">
              {[...bySubject.entries()]
                .sort((a, b) => b[1].q - a[1].q)
                .map(([s, v]) => (
                  <li key={s}>
                    <p className="mb-1 flex justify-between text-sm">
                      <span>{s}</span>
                      <span className="text-xs text-muted">{v.q} questões</span>
                    </p>
                    {v.q > 0 ? <Progress value={(v.c / v.q) * 100} /> : <p className="text-xs text-muted">{v.min} min de aula</p>}
                  </li>
                ))}
            </ul>
          )}
        </Card>
        <Card title="Temas frágeis (< 70%)">
          {weak.length === 0 ? (
            <Empty>Nenhum tema frágil com 5+ questões. 💪</Empty>
          ) : (
            <ul className="grid gap-2 text-sm">
              {weak.map(([t, v]) => (
                <li key={t} className="flex justify-between gap-2">
                  <span>{t}</span>
                  <Badge tone="danger">{Math.round((v.c / v.q) * 100)}%</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Últimos registros">
        {logs.length === 0 ? (
          <Empty>Nada registrado nos últimos 90 dias.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {logs.slice(0, 15).map((l) => (
              <li key={l.id} className="flex items-start gap-2 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p>
                    <span className="font-medium">{l.topic ?? l.subject}</span>{" "}
                    <span className="text-xs text-muted">
                      {STUDY_KIND[l.kind as keyof typeof STUDY_KIND]} · {l.subject} · {shortDate(l.studied_on)}
                      {l.questions ? ` · ${l.correct ?? 0}/${l.questions}` : ""}
                      {l.minutes ? ` · ${l.minutes} min` : ""}
                    </span>
                  </p>
                  {l.notes && <p className="mt-0.5 whitespace-pre-wrap text-xs text-muted">{l.notes}</p>}
                </div>
                <form action={deleteStudyLog}>
                  <input type="hidden" name="id" value={l.id} />
                  <SubmitButton pendingText="" title="Apagar registro" className={iconBtnCls}>
                    <Trash2 size={14} aria-hidden />
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function Stat({ label, value, tone }: { label: string; value: string; tone?: "ok" | "danger" }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3">
      <p className="text-[11px] text-muted">{label}</p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${tone === "ok" ? "text-emerald-700 dark:text-emerald-400" : tone === "danger" ? "text-danger" : ""}`}>
        {value}
      </p>
    </div>
  );
}

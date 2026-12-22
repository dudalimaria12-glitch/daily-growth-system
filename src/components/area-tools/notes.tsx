import Link from "next/link";
import { Check, ChevronDown, ExternalLink, Trash2 } from "lucide-react";
import { createLibraryItem, deleteLibraryItem, setLibraryStatus } from "@/lib/actions/library";
import { deadline, shortDate, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { LIBRARY_KIND, LIBRARY_STATUS } from "@/lib/options";
import { SubmitButton } from "../submit-button";
import { Badge, btnCls, Card, Empty, Extras, iconBtnCls, inputCls, linkCls } from "../ui";

type Item = {
  id: string;
  kind: keyof typeof LIBRARY_KIND;
  title: string;
  body: string | null;
  url: string | null;
  status: keyof typeof LIBRARY_STATUS | null;
  due_date: string | null;
  created_at: string;
};

/**
 * Lista de itens da biblioteca ligados a uma área, filtrados por tipos.
 * Serve para checklist de documentos, cursos, reflexões, listas de compras etc.
 */
export async function AreaNotes({
  areaId,
  kinds,
  title,
  placeholder,
  checklist = false,
  withDue = false,
  withBody = true,
}: {
  areaId: string;
  kinds: (keyof typeof LIBRARY_KIND)[];
  title: string;
  placeholder: string;
  checklist?: boolean;
  withDue?: boolean;
  withBody?: boolean;
}) {
  const { supabase } = await getDb();
  const items = ((
    await supabase
      .from("library_items")
      .select("id, kind, title, body, url, status, due_date, created_at")
      .eq("area_id", areaId)
      .in("kind", kinds)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(50)
  ).data ?? []) as Item[];
  const today = todayISO();
  // Só o título para escrever: cabe em uma linha com o botão.
  const compact = kinds.length === 1 && !withDue;
  // Tipo e vencimento juntos não deixam espaço para o título: ele fica com a linha inteira.
  const crowded = kinds.length > 1 && withDue;
  const sorted = checklist ? [...items].sort((a, b) => Number(a.status === "concluido") - Number(b.status === "concluido")) : items;

  return (
    <Card
      title={title}
      action={
        <Link href="/biblioteca" className={`text-sm ${linkCls}`}>
          Biblioteca
        </Link>
      }
    >
      <form action={createLibraryItem} className="@container grid grid-cols-1 gap-1">
        <input type="hidden" name="area_id" value={areaId} />
        {checklist && <input type="hidden" name="status" value="quero" />}
        <div className={`flex flex-wrap gap-2 ${crowded ? "" : "@lg:flex-nowrap"}`}>
          <input name="title" required placeholder={placeholder} className={`${inputCls} ${compact ? "flex-1" : crowded ? "basis-full" : "basis-full @lg:basis-auto"}`} aria-label="Título" />
          {kinds.length > 1 ? (
            <select name="kind" className={`${inputCls} ${crowded ? "basis-full" : "flex-1"} @lg:w-auto! @lg:flex-none`} aria-label="Tipo" defaultValue={kinds[0]}>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {LIBRARY_KIND[k]}
                </option>
              ))}
            </select>
          ) : (
            <input type="hidden" name="kind" value={kinds[0]} />
          )}
          {withDue && (
            <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted @lg:flex-none">
              Vence
              <input type="date" name="due_date" className={`${inputCls} px-2.5! @lg:w-auto!`} />
            </label>
          )}
          <SubmitButton className={btnCls} pendingText="…">
            Adicionar
          </SubmitButton>
        </div>
        {withBody && (
          <Extras label="Escrever detalhes">
            <textarea name="body" rows={4} placeholder="Texto, passo a passo ou link" className={inputCls} aria-label="Detalhes" />
          </Extras>
        )}
      </form>

      <div className="mt-2">
        {sorted.length === 0 ? (
          <Empty>Nada registrado ainda.</Empty>
        ) : (
          <ul className="-mb-2 divide-y divide-line">
            {sorted.map((i) => (
              <NoteRow key={i.id} item={i} checklist={checklist} showKind={kinds.length > 1} today={today} />
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

function NoteRow({ item: i, checklist, showKind, today }: { item: Item; checklist: boolean; showKind: boolean; today: string }) {
  const done = i.status === "concluido";
  const heading = (
    <>
      <span className={`text-item leading-snug ${done ? "text-muted line-through" : "font-medium"}`}>{i.title}</span>
      {(showKind || !checklist) && (
        <span className="text-note text-muted">
          {[showKind && LIBRARY_KIND[i.kind], !checklist && shortDate(i.created_at.slice(0, 10))].filter(Boolean).join(" · ")}
        </span>
      )}
      {i.due_date && <Badge tone={!done && i.due_date < today ? "danger" : "muted"}>{!done && i.due_date < today ? "venceu" : "vence"} {deadline(i.due_date)}</Badge>}
    </>
  );
  const headingCls = "flex min-h-10 flex-wrap items-center gap-x-2.5 gap-y-1 py-1.5";
  return (
    <li className="flex items-start gap-1 py-0.5">
      {checklist && (
        <form action={setLibraryStatus} className="-ml-2">
          <input type="hidden" name="id" value={i.id} />
          <input type="hidden" name="status" value={done ? "quero" : "concluido"} />
          <SubmitButton
            pendingText=""
            title={done ? "Desmarcar" : "Marcar como feito"}
            className="group/check grid size-10 cursor-pointer place-items-center rounded-lg disabled:opacity-55"
          >
            <span
              className={`grid size-6 place-items-center rounded-md border-2 transition-colors ${done ? "border-brand bg-brand text-on-brand" : "border-field text-transparent group-hover/check:border-brand group-hover/check:text-brand"}`}
            >
              <Check size={14} strokeWidth={3} aria-hidden />
            </span>
          </SubmitButton>
        </form>
      )}
      {i.body ? (
        <details className="group/note min-w-0 flex-1">
          <summary className={`${headingCls} cursor-pointer list-none rounded-lg transition-colors hover:text-brand`}>
            {heading}
            <ChevronDown size={16} aria-hidden className="shrink-0 text-muted transition-transform group-open/note:rotate-180" />
          </summary>
          <p className="max-w-[58ch] pb-2 text-sm whitespace-pre-wrap text-muted">{i.body}</p>
        </details>
      ) : (
        <div className={`${headingCls} min-w-0 flex-1`}>{heading}</div>
      )}
      {i.url && (
        <a href={i.url} target="_blank" rel="noreferrer" className={iconBtnCls} aria-label={`Abrir ${i.title}`} title="Abrir link">
          <ExternalLink size={16} aria-hidden />
        </a>
      )}
      <form action={deleteLibraryItem}>
        <input type="hidden" name="id" value={i.id} />
        <SubmitButton pendingText="" title="Apagar" className={iconBtnCls}>
          <Trash2 size={15} aria-hidden />
        </SubmitButton>
      </form>
    </li>
  );
}

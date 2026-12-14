import Link from "next/link";
import { Check, ExternalLink, Trash2 } from "lucide-react";
import { createLibraryItem, deleteLibraryItem, setLibraryStatus } from "@/lib/actions/library";
import { shortDate, todayISO } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { LIBRARY_KIND, LIBRARY_STATUS } from "@/lib/options";
import { SubmitButton } from "../submit-button";
import { Badge, btnCls, Card, Empty, iconBtnCls, inputCls } from "../ui";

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
  const sorted = checklist ? [...items].sort((a, b) => Number(a.status === "concluido") - Number(b.status === "concluido")) : items;

  return (
    <Card
      title={title}
      action={
        <Link href="/biblioteca" className="text-xs text-brand">
          Biblioteca →
        </Link>
      }
    >
      {sorted.length === 0 ? (
        <Empty>Nada registrado ainda.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {sorted.map((i) => {
            const done = i.status === "concluido";
            return (
              <li key={i.id} className="flex items-start gap-2 py-2">
                {checklist && (
                  <form action={setLibraryStatus}>
                    <input type="hidden" name="id" value={i.id} />
                    <input type="hidden" name="status" value={done ? "quero" : "concluido"} />
                    <SubmitButton
                      pendingText=""
                      title={done ? "Desmarcar" : "Marcar como feito"}
                      className={`mt-0.5 grid size-6 place-items-center rounded-md border-2 ${done ? "border-brand bg-brand text-on-brand" : "border-line"}`}
                    >
                      {done && <Check size={14} aria-hidden />}
                    </SubmitButton>
                  </form>
                )}
                <div className="min-w-0 flex-1 text-sm">
                  <details>
                    <summary className="cursor-pointer list-none">
                      <span className={done ? "text-muted line-through" : "font-medium"}>{i.title}</span>{" "}
                      {kinds.length > 1 && <Badge>{LIBRARY_KIND[i.kind]}</Badge>}{" "}
                      {i.due_date && (
                        <Badge tone={!done && i.due_date < today ? "danger" : "muted"}>vence {shortDate(i.due_date)}</Badge>
                      )}
                      {!checklist && <span className="ml-1 text-xs text-muted">{shortDate(i.created_at.slice(0, 10))}</span>}
                    </summary>
                    {i.body && <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{i.body}</p>}
                  </details>
                </div>
                {i.url && (
                  <a href={i.url} target="_blank" rel="noreferrer" className={iconBtnCls} title="Abrir link">
                    <ExternalLink size={14} aria-hidden />
                  </a>
                )}
                <form action={deleteLibraryItem}>
                  <input type="hidden" name="id" value={i.id} />
                  <SubmitButton pendingText="" title="Apagar" className={iconBtnCls}>
                    <Trash2 size={14} aria-hidden />
                  </SubmitButton>
                </form>
              </li>
            );
          })}
        </ul>
      )}
      <form action={createLibraryItem} className="mt-3 grid gap-2">
        <input type="hidden" name="area_id" value={areaId} />
        {checklist && <input type="hidden" name="status" value="quero" />}
        <div className="flex flex-wrap gap-2">
          <input name="title" required placeholder={placeholder} className={`${inputCls} min-w-40 flex-1`} aria-label="Título" />
          {kinds.length > 1 ? (
            <select name="kind" className={`${inputCls} w-auto!`} aria-label="Tipo" defaultValue={kinds[0]}>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {LIBRARY_KIND[k]}
                </option>
              ))}
            </select>
          ) : (
            <input type="hidden" name="kind" value={kinds[0]} />
          )}
          {withDue && <input type="date" name="due_date" className={`${inputCls} w-auto!`} aria-label="Vencimento" />}
          <SubmitButton className={btnCls}>Adicionar</SubmitButton>
        </div>
        {withBody && <textarea name="body" rows={2} placeholder="Detalhes (opcional)" className={inputCls} aria-label="Detalhes" />}
      </form>
    </Card>
  );
}

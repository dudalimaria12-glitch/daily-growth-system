import { Trash2 } from "lucide-react";
import { createContact, deleteContact, updateContact } from "@/lib/actions/areas";
import { shortDate } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { formatMoney } from "@/lib/form";
import { CONTACT_STAGE, keys } from "@/lib/options";
import { SubmitButton } from "../submit-button";
import { btnCls, Card, Empty, Extras, Field, inputCls, Options, Stage, Stages, textDangerCls } from "../ui";

type Contact = {
  id: string;
  name: string;
  kind: string;
  stage: keyof typeof CONTACT_STAGE | null;
  amount: number | null;
  next_step: string | null;
  instagram: string | null;
  whatsapp: string | null;
  email: string | null;
  notes: string | null;
  last_contact_at: string | null;
};

/** Pipeline de contatos: patrocinadores, marcas, clientes. Valores e próximo passo. */
export async function ContactPipeline({
  context,
  title,
  namePlaceholder,
  amountLabel = "Valor (R$)",
}: {
  context: "daily" | "glow" | "agencia" | "medicina" | "pessoal";
  title: string;
  namePlaceholder: string;
  amountLabel?: string;
}) {
  const { supabase } = await getDb();
  const contacts = ((
    await supabase
      .from("contacts")
      .select("id, name, kind, stage, amount, next_step, instagram, whatsapp, email, notes, last_contact_at")
      .eq("context", context)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
  ).data ?? []) as Contact[];
  const won = contacts.filter((c) => c.stage === "fechado" || c.stage === "ativo").reduce((s, c) => s + Number(c.amount ?? 0), 0);
  const open = contacts
    .filter((c) => c.stage === "conversa" || c.stage === "proposta")
    .reduce((s, c) => s + Number(c.amount ?? 0), 0);

  return (
    <Card title={title}>
      <dl className="mb-3 flex flex-wrap gap-x-8 gap-y-1 text-sm">
        <div className="flex flex-wrap gap-x-1.5">
          <dt className="text-muted">Fechado ou ativo</dt>
          <dd className="font-semibold text-ok">{formatMoney(won)}</dd>
        </div>
        <div className="flex flex-wrap gap-x-1.5">
          <dt className="text-muted">Em negociação</dt>
          <dd className="font-semibold">{formatMoney(open)}</dd>
        </div>
      </dl>

      <form action={createContact} className="@container grid grid-cols-1 gap-1">
        <input type="hidden" name="context" value={context} />
        <div className="flex gap-2">
          <input name="name" required placeholder={namePlaceholder} className={inputCls} aria-label={namePlaceholder} />
          <SubmitButton className={btnCls} pendingText="…">
            Adicionar
          </SubmitButton>
        </div>
        <Extras label="Etapa, valor e próximo passo">
          <div className="grid gap-3 @lg:grid-cols-3">
            <Field label="Etapa">
              <select name="stage" defaultValue="prospect" className={inputCls}>
                <Options map={CONTACT_STAGE} />
              </select>
            </Field>
            <Field label={amountLabel}>
              <input name="amount" inputMode="decimal" className={inputCls} placeholder="0,00" />
            </Field>
            <Field label="Tipo">
              <select name="kind" defaultValue={context === "agencia" ? "pessoa" : "marca"} className={inputCls}>
                <option value="marca">Marca</option>
                <option value="empresa">Empresa</option>
                <option value="pessoa">Pessoa</option>
              </select>
            </Field>
            <Field label="Próximo passo" className="@lg:col-span-3">
              <input name="next_step" className={inputCls} placeholder="Ex.: mandar mídia kit até sexta" />
            </Field>
          </div>
        </Extras>
      </form>

      <div className="mt-3">
        {contacts.length === 0 ? (
          <Empty>Ninguém cadastrado ainda.</Empty>
        ) : (
          <Stages>
            {keys(CONTACT_STAGE).map((s) => {
              const list = contacts.filter((c) => (c.stage ?? "prospect") === s);
              return list.length === 0 ? null : (
                <Stage key={s} name={CONTACT_STAGE[s]} count={list.length}>
                  {list.map((c) => (
                    <ContactRow key={c.id} contact={c} amountLabel={amountLabel} />
                  ))}
                </Stage>
              );
            })}
          </Stages>
        )}
      </div>
    </Card>
  );
}

function ContactRow({ contact: c, amountLabel }: { contact: Contact; amountLabel: string }) {
  return (
    <li className="py-0.5">
      <details>
        <summary className="flex min-h-10 cursor-pointer list-none items-start justify-between gap-3 rounded-lg py-2 transition-colors hover:text-brand">
          <span className="min-w-0">
            <span className="block text-item leading-snug font-medium">{c.name}</span>
            {c.next_step && <span className="mt-0.5 block text-note text-pretty text-muted">Próximo passo: {c.next_step}</span>}
          </span>
          {c.amount ? <span className="shrink-0 text-sm leading-snug font-semibold tabular-nums">{formatMoney(Number(c.amount))}</span> : null}
        </summary>
        <form action={updateContact} className="mt-1 mb-2 grid gap-3 rounded-xl bg-bg p-3 @lg:grid-cols-2">
          <input type="hidden" name="id" value={c.id} />
          <Field label="Nome">
            <input name="name" defaultValue={c.name} required className={inputCls} />
          </Field>
          <Field label="Etapa">
            <select name="stage" defaultValue={c.stage ?? "prospect"} className={inputCls}>
              <Options map={CONTACT_STAGE} />
            </select>
          </Field>
          <Field label={amountLabel}>
            <input name="amount" inputMode="decimal" defaultValue={c.amount ? String(c.amount).replace(".", ",") : ""} className={inputCls} />
          </Field>
          <Field label="Próximo passo">
            <input name="next_step" defaultValue={c.next_step ?? ""} className={inputCls} />
          </Field>
          <Field label="Instagram">
            <input name="instagram" defaultValue={c.instagram ?? ""} className={inputCls} />
          </Field>
          <Field label="WhatsApp">
            <input name="whatsapp" defaultValue={c.whatsapp ?? ""} className={inputCls} />
          </Field>
          <Field label="E-mail" className="@lg:col-span-2">
            <input name="email" type="email" defaultValue={c.email ?? ""} className={inputCls} />
          </Field>
          <Field label="Notas (escopo, contrapartidas, entregas)" className="@lg:col-span-2">
            <textarea name="notes" rows={3} defaultValue={c.notes ?? ""} className={inputCls} />
          </Field>
          <p className="text-xs text-muted @lg:col-span-2">Último contato: {c.last_contact_at ? shortDate(c.last_contact_at) : "sem registro"}</p>
          <div className="@lg:col-span-2">
            <SubmitButton className={btnCls}>Salvar</SubmitButton>
          </div>
        </form>
        <form action={deleteContact} className="mb-1">
          <input type="hidden" name="id" value={c.id} />
          <SubmitButton pendingText="Apagando…" className={textDangerCls}>
            <Trash2 size={15} aria-hidden /> Apagar contato
          </SubmitButton>
        </form>
      </details>
    </li>
  );
}

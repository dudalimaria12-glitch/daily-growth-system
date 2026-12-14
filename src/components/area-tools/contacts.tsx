import { Trash2 } from "lucide-react";
import { createContact, deleteContact, updateContact } from "@/lib/actions/areas";
import { shortDate } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { formatMoney } from "@/lib/form";
import { CONTACT_STAGE } from "@/lib/options";
import { SubmitButton } from "../submit-button";
import { Badge, btnCls, Card, Empty, Field, iconBtnCls, inputCls, Options } from "../ui";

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
  const stages = Object.keys(CONTACT_STAGE) as (keyof typeof CONTACT_STAGE)[];
  const won = contacts.filter((c) => c.stage === "fechado" || c.stage === "ativo").reduce((s, c) => s + Number(c.amount ?? 0), 0);
  const open = contacts
    .filter((c) => c.stage === "conversa" || c.stage === "proposta")
    .reduce((s, c) => s + Number(c.amount ?? 0), 0);

  return (
    <Card title={title}>
      <div className="mb-3 flex flex-wrap gap-2 text-xs">
        <Badge tone="ok">Fechado/ativo: {formatMoney(won)}</Badge>
        <Badge tone="brand">Em negociação: {formatMoney(open)}</Badge>
      </div>
      {contacts.length === 0 ? (
        <Empty>Ninguém cadastrado ainda.</Empty>
      ) : (
        <div className="grid gap-3">
          {stages.map((s) => {
            const list = contacts.filter((c) => (c.stage ?? "prospect") === s);
            if (!list.length) return null;
            return (
              <div key={s}>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
                  {CONTACT_STAGE[s]} ({list.length})
                </h3>
                <ul className="grid gap-2">
                  {list.map((c) => (
                    <li key={c.id} className="flex items-start gap-2 rounded-xl border border-line px-3 py-2">
                      <details className="min-w-0 flex-1">
                        <summary className="cursor-pointer list-none text-sm">
                          <span className="font-medium">{c.name}</span>{" "}
                          {c.amount ? <Badge tone="ok">{formatMoney(Number(c.amount))}</Badge> : null}{" "}
                          {c.next_step && <span className="text-xs text-muted">→ {c.next_step}</span>}
                        </summary>
                        <form action={updateContact} className="mt-2 grid gap-2 rounded-xl bg-surface-2 p-3 sm:grid-cols-2">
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
                          <Field label="E-mail" className="sm:col-span-2">
                            <input name="email" type="email" defaultValue={c.email ?? ""} className={inputCls} />
                          </Field>
                          <Field label="Notas (escopo, contrapartidas, entregas)" className="sm:col-span-2">
                            <textarea name="notes" rows={3} defaultValue={c.notes ?? ""} className={inputCls} />
                          </Field>
                          <p className="text-xs text-muted sm:col-span-2">
                            Último contato: {c.last_contact_at ? shortDate(c.last_contact_at) : "—"}
                          </p>
                          <div className="sm:col-span-2">
                            <SubmitButton className={btnCls}>Salvar</SubmitButton>
                          </div>
                        </form>
                      </details>
                      <form action={deleteContact}>
                        <input type="hidden" name="id" value={c.id} />
                        <SubmitButton pendingText="" title="Apagar" className={iconBtnCls}>
                          <Trash2 size={14} aria-hidden />
                        </SubmitButton>
                      </form>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
      <form action={createContact} className="mt-4 grid gap-2 border-t border-line pt-4 sm:grid-cols-2">
        <input type="hidden" name="context" value={context} />
        <Field label="Nome">
          <input name="name" required placeholder={namePlaceholder} className={inputCls} />
        </Field>
        <Field label="Tipo">
          <select name="kind" defaultValue={context === "agencia" ? "pessoa" : "marca"} className={inputCls}>
            <option value="marca">Marca</option>
            <option value="empresa">Empresa</option>
            <option value="pessoa">Pessoa</option>
          </select>
        </Field>
        <Field label="Etapa">
          <select name="stage" defaultValue="prospect" className={inputCls}>
            <Options map={CONTACT_STAGE} />
          </select>
        </Field>
        <Field label={amountLabel}>
          <input name="amount" inputMode="decimal" className={inputCls} placeholder="0,00" />
        </Field>
        <Field label="Próximo passo" className="sm:col-span-2">
          <input name="next_step" className={inputCls} placeholder="Ex.: mandar mídia kit até sexta" />
        </Field>
        <div className="sm:col-span-2">
          <SubmitButton className={btnCls}>Adicionar</SubmitButton>
        </div>
      </form>
    </Card>
  );
}

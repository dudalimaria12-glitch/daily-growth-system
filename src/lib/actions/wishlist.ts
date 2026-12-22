"use server";

import { check, getDb } from "@/lib/db";
import { bool, date, int, money, oneOf, required, str, uuid } from "@/lib/form";
import { todayISO } from "@/lib/dates";
import { keys, LEDGERS } from "@/lib/options";
import { nowISO, refresh } from "./shared";

const HORIZONS = ["curto", "longo"] as const;

function url(fd: FormData) {
  const v = str(fd, "url", 1000);
  if (!v) return null;
  const full = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    new URL(full);
    return full;
  } catch {
    return null;
  }
}

function priority(fd: FormData) {
  const p = int(fd, "priority");
  return p && p >= 1 && p <= 3 ? p : 2;
}

export async function createWish(fd: FormData) {
  const { supabase, user } = await getDb();
  check(
    await supabase.from("wishlist_items").insert({
      user_id: user.id,
      ledger: oneOf(fd, "ledger", keys(LEDGERS)) ?? "pessoal",
      horizon: oneOf(fd, "horizon", HORIZONS) ?? "curto",
      title: required(fd, "title", 200),
      price: money(fd, "price"),
      saved: money(fd, "saved") ?? 0,
      priority: priority(fd),
      url: url(fd),
      notes: str(fd, "notes", 2000),
      target_date: date(fd, "target_date"),
    }),
  );
  refresh(fd);
}

export async function updateWish(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(
    await supabase
      .from("wishlist_items")
      .update({
        horizon: oneOf(fd, "horizon", HORIZONS) ?? "curto",
        title: required(fd, "title", 200),
        price: money(fd, "price"),
        saved: money(fd, "saved") ?? 0,
        priority: priority(fd),
        url: url(fd),
        notes: str(fd, "notes", 2000),
        target_date: date(fd, "target_date"),
      })
      .eq("id", id),
  );
  refresh(fd);
}

/** Soma (ou tira, com valor negativo no botão "retirar") um valor ao que já foi guardado. */
export async function addWishSavings(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  const amount = money(fd, "amount");
  if (!id || !amount) throw new Error("Informe quanto você guardou.");
  const sign = fd.get("op") === "retirar" ? -1 : 1;
  const [row] = check(await supabase.from("wishlist_items").select("saved").eq("id", id)) as { saved: number }[];
  if (!row) return;
  const saved = Math.max(0, Math.round((Number(row.saved) + sign * amount) * 100) / 100);
  check(await supabase.from("wishlist_items").update({ saved }).eq("id", id));
  refresh(fd);
}

export async function moveWish(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  const horizon = oneOf(fd, "horizon", HORIZONS);
  if (!id || !horizon) return;
  check(await supabase.from("wishlist_items").update({ horizon }).eq("id", id));
  refresh(fd);
}

/** Marca como comprado e, se pedido, lança a despesa no livro do item. */
export async function purchaseWish(fd: FormData) {
  const { supabase, user } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  const [item] = check(
    await supabase.from("wishlist_items").select("ledger, title, price").eq("id", id).is("deleted_at", null),
  ) as { ledger: string; title: string; price: number | null }[];
  if (!item) return;
  const on = date(fd, "purchased_at") ?? todayISO();
  const amount = money(fd, "amount") ?? (item.price ? Number(item.price) : null);
  if (bool(fd, "launch")) {
    if (!amount) throw new Error("Informe quanto custou para lançar a despesa.");
    check(
      await supabase.from("transactions").insert({
        user_id: user.id,
        ledger: item.ledger,
        kind: "despesa",
        amount,
        occurred_on: on,
        category: str(fd, "category", 80) ?? "Wishlist",
        description: item.title,
        status: "pago",
      }),
    );
  }
  check(await supabase.from("wishlist_items").update({ purchased_at: on, ...(amount ? { price: amount } : {}) }).eq("id", id));
  refresh(fd);
}

export async function unpurchaseWish(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("wishlist_items").update({ purchased_at: null }).eq("id", id));
  refresh(fd);
}

export async function deleteWish(fd: FormData) {
  const { supabase } = await getDb();
  const id = uuid(fd, "id");
  if (!id) return;
  check(await supabase.from("wishlist_items").update({ deleted_at: nowISO() }).eq("id", id));
  refresh(fd);
}

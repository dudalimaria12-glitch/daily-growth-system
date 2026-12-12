import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { safePath } from "@/lib/form";

/** Atualiza todas as telas depois de uma mudança e, se pedido, volta para uma página. */
export function refresh(fd?: FormData) {
  revalidatePath("/", "layout");
  const back = fd ? safePath(fd) : null;
  if (back) redirect(back);
}

export const nowISO = () => new Date().toISOString();

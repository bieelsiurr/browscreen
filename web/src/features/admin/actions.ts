"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { endSessions } from "@/server/admin/people";

// Las acciones son direcciones públicas. endSessions comprueba que quien lo pide es Admin.
const text = (form: FormData, key: string) => { const value = form.get(key); return typeof value === "string" ? value.trim() : ""; };
export async function closeSessions(form: FormData) {
  const id = text(form, "id");
  await endSessions(id);
  revalidatePath("/es/admin", "layout");
  redirect(`/es/admin/cuentas/${encodeURIComponent(id)}?aviso=sesiones`);
}

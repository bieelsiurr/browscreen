"use server";
import { revalidatePath } from "next/cache";
import { closeReport, deleteReport } from "@/server/reports";

/** closeReport y deleteReport comprueban que quien lo pide es Admin. */
export async function changeReport(form: FormData) {
  const id = form.get("id"), what = form.get("what");
  if (typeof id !== "string") return;
  if (what === "borrar") await deleteReport(id);
  else if (what === "resolver" || what === "reabrir") await closeReport(id, what === "resolver");
  revalidatePath("/es/admin", "layout");
}

import { ranges, readPeriod } from "@/features/admin/period";
import { note } from "@/server/admin/audit";
import { toCsv } from "@/server/admin/csv";
import { findAccounts } from "@/server/admin/people";
import { requireAdmin } from "@/server/auth/viewer";

const MAX = 10_000, day = (date: Date) => date.toISOString().slice(0, 10);
/** Datos del panel en CSV. Solo para Admin: a los demás les responde como si no existiera. */
export async function GET(request: Request) {
  await requireAdmin();
  const query = new URL(request.url).searchParams, what = query.get("que");
  let csv = "";
  if (what === "dias") {
    const { load } = readPeriod({ dias: query.get("dias") ?? String(ranges[1]) }), report = await load();
    csv = toCsv(["Día", "Visitas", "Páginas vistas", "Descargas", "Altas"], report.days.map((row) => [row.day, row.entries, row.visits, row.downloads, row.signups]));
  } else if (what === "cuentas") {
    const { rows } = await findAccounts("", 1, "todas", MAX);
    csv = toCsv(["Correo", "Nombre", "Alta", "Rol", "PC con la app"], rows.map((row) => [row.email, row.name, day(row.createdAt), row.role, row.devices]));
  } else return new Response(null, { status: 404 });
  if (what !== "dias") await note("export", "Cuentas");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="browscreen-${what}.csv"`, "Cache-Control": "no-store" } });
}

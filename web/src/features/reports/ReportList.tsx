import Link from "next/link";
import type { ReactNode } from "react";
import { smallButton as button } from "@/features/admin/button";
import { Press } from "@/features/admin/Press";
import { pillClass } from "@/components/ui/Button";
import type { getReports } from "@/server/reports";
import { changeReport } from "./actions";

type Props = { reports: Awaited<ReturnType<typeof getReports>>; closed: boolean; urls: { open: string; closed: string }; children?: ReactNode };
const moment = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" }), number = new Intl.NumberFormat("es-ES");

/** Problemas enviados desde la aplicación. El texto lo escribe cualquiera: se enseña siempre como texto. */
export function ReportList({ reports, closed, urls, children }: Props) {
  return (
    <section id="informes">
      <div data-fijo className="flex flex-wrap items-center justify-between gap-5">
        {children}
        <nav aria-label="Estado de los informes" className="flex flex-wrap gap-2">
          <Link href={urls.open} aria-current={!closed ? "true" : undefined} className={pillClass(!closed)}>Abiertos {number.format(reports.open)}</Link>
          <Link href={urls.closed} aria-current={closed ? "true" : undefined} className={pillClass(closed)}>Resueltos {number.format(reports.closed)}</Link>
        </nav>
      </div>
      {reports.rows.length ? <ul className="mt-6">{reports.rows.map((item) => (
        <li key={item.id} className="grid gap-x-8 gap-y-4 border-t border-white/10 py-6 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <p className="text-[0.9375rem] text-suave">{moment.format(item.createdAt)} · Windows {item.version}{item.locale === "en" && " · En inglés"}</p>
            <p className="mt-2 max-w-[75ch] text-lg break-words whitespace-pre-wrap">{item.message}</p>
            {item.email ? <a href={`mailto:${encodeURIComponent(item.email)}?subject=Browscreen`} className="enlace mt-2 inline-flex min-h-11 items-center font-semibold break-all text-neon underline underline-offset-4">{item.email}</a> : <p className="mt-2 text-suave">Sin correo de respuesta</p>}
            {item.details && <details><summary className="inline-flex min-h-11 items-center font-semibold text-neon">Datos técnicos</summary><pre tabIndex={0} role="region" aria-label="Datos técnicos" className="mt-2 max-h-96 overflow-auto rounded-2xl bg-black/25 p-4 text-sm break-words whitespace-pre-wrap">{item.details}</pre></details>}
          </div>
          <form action={changeReport} className="flex flex-wrap items-start gap-2"><input type="hidden" name="id" value={item.id} />
            <Press name="what" value={closed ? "reabrir" : "resolver"} className={button}>{closed ? "Reabrir" : "Resuelto"}</Press>
            {closed && <Press name="what" value="borrar" className={button}>Borrar</Press>}
          </form>
        </li>
      ))}</ul> : <p className="mt-6 text-suave">{closed ? "Ninguno resuelto todavía." : "Nada pendiente."}</p>}
      {reports.more && <p className="mt-4 text-suave">Se muestran los 50 más recientes.</p>}
    </section>
  );
}

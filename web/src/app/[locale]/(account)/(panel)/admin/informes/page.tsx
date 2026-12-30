import type { Metadata } from "next";
import Link from "next/link";
import { LuSearch } from "react-icons/lu";
import { buttonClass, pillClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Section";
import { Head } from "@/features/admin/parts";
import { one, readPeriod, type Query } from "@/features/admin/period";
import { ReportList } from "@/features/reports/ReportList";
import { getReports } from "@/server/reports";

export const metadata: Metadata = { title: "Informes" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams, closed = query.informes === "resueltos", search = one(query.buscar), version = one(query.version, 20), reports = await getReports(closed, search, version), period = readPeriod(query);
  const url = (change: Record<string, string>) => period.url("/informes", { informes: closed ? "resueltos" : "", buscar: search, version, ...change });
  return <>
    <Head title="Informes" text="Problemas enviados desde la aplicación. Se borran al año." />
    <ReportList reports={reports} closed={closed} urls={{ open: url({ informes: "" }), closed: url({ informes: "resueltos" }) }}>
      <form className="flex w-full max-w-[30rem] gap-3" action="/es/admin/informes">{closed && <input type="hidden" name="informes" value="resueltos" />}{version && <input type="hidden" name="version" value={version} />}<input key={search} type="search" name="buscar" defaultValue={search} aria-label="Buscar en los informes" placeholder="Texto, correo o dato técnico" className={inputClass} /><button aria-label="Buscar" className={buttonClass("ghost")}><LuSearch aria-hidden="true" /></button></form>
      {reports.versions.length > 1 && <nav aria-label="Versión" className="order-last flex w-full flex-wrap gap-2"><Link href={url({ version: "" })} aria-current={!version ? "true" : undefined} className={pillClass(!version)}>Todas las versiones</Link>{reports.versions.map((item) => <Link key={item.version} href={url({ version: item.version })} aria-current={item.version === version ? "true" : undefined} className={pillClass(item.version === version)}>{item.version} · {item.total}</Link>)}</nav>}
    </ReportList>
  </>;
}

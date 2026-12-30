import Link from "next/link";
import { LuArrowRight, LuCircleCheck } from "react-icons/lu";
import { features } from "@/config/features";
import { DayChart } from "@/features/admin/DayChart";
import { Block, Empty, Facts, Funnel, Head, Ranking, smallButton } from "@/features/admin/parts";
import { readPeriod, type Query } from "@/features/admin/period";
import { showCountry, showMoment, showNumber, showPage, showShare } from "@/features/admin/show";
import { auditNames, getAudit } from "@/server/admin/audit";
import { findAccounts, getDevices } from "@/server/admin/people";
import { countOpen } from "@/server/reports";
import { publishing } from "@/server/admin/health";

export default async function AdminPage({ searchParams }: { searchParams: Promise<Query> }) {
  const period = readPeriod(await searchParams), { range, url } = period;
  const [report, open, people, devices, history, opening] = await Promise.all([period.load(), countOpen(), findAccounts("", 1, "todas", 5), features.licenses ? getDevices() : null, getAudit(5), publishing()]);
  const { totals, before, days, earlier } = report, series = (key: "entries" | "visits" | "downloads" | "signups") => days.map((day, i) => ({ day: day.day, value: day[key], before: earlier[i][key] }));
  const seen = report.top("visit").find((row) => row.label === "/descargar")?.count ?? 0, missing = opening.filter((item) => !item.ok).length;
  const tasks = [
    open > 0 && { text: `${showNumber(open)} ${open === 1 ? "informe abierto" : "informes abiertos"}`, href: url("/informes") },
    !opening.at(-1)!.ok && { text: `La web está cerrada al público. Faltan ${missing} cosas para abrirla`, href: `${url("/estado")}#abrir` },
  ].filter((item) => !!item);
  return <>
    <Head title="Cómo va" text={`Comparado con los ${range} días anteriores.`} period={period} />
    <Facts items={[
      { label: "Visitas", value: showNumber(totals.entries), now: totals.entries, before: before.entries },
      { label: "Páginas vistas", value: showNumber(totals.visits), now: totals.visits, before: before.visits },
      { label: "Descargas", value: showNumber(totals.downloads), now: totals.downloads, before: before.downloads, note: totals.entries > 0 && <span>{showShare(totals.downloads, totals.entries)} de las visitas</span> },
      { label: "Altas", value: showNumber(totals.signups), now: totals.signups, before: before.signups, note: <span>{showNumber(report.accounts)} en total</span> },
    ]} />
    <div className="py-10"><DayChart key={`${range}${period.example}`} title="Evolución" series={[
      { name: "Visitas", unit: ["visita", "visitas"], points: series("entries") }, { name: "Páginas", unit: ["página vista", "páginas vistas"], points: series("visits") }, { name: "Descargas", unit: ["descarga", "descargas"], points: series("downloads") }, { name: "Altas", unit: ["alta", "altas"], points: series("signups") },
    ]} /></div>
    <div className="grid gap-x-16 xl:grid-cols-2">
      <Block title="Pendiente">{tasks.length ? <ul>{tasks.map((task) => <li key={task.href} className="border-t border-white/10 first:border-0"><Link href={task.href} className="enlace flex min-h-13 items-center justify-between gap-4 py-2 font-semibold">{task.text}<LuArrowRight aria-hidden="true" className="shrink-0 text-neon" /></Link></li>)}</ul> : <p className="flex items-center gap-2.5"><LuCircleCheck aria-hidden="true" className="text-neon" />Nada pendiente.</p>}</Block>
      <Block title="De la visita a la descarga" text="Aproximado: son totales, no el recorrido de cada persona."><Funnel steps={[{ label: "Visitas", count: totals.entries }, { label: "Ven la página Descargar", count: seen }, { label: "Bajan el instalador", count: totals.downloads }]} /></Block>
    </div>
    <div className="grid gap-x-16 gap-y-10 border-t border-white/12 py-9 xl:grid-cols-3">
      <Ranking title="Páginas" rows={report.top("visit")} name={showPage} limit={5} empty="Todavía no hay visitas." />
      <Ranking title="De dónde vienen" rows={report.top("source")} name={sourceName} limit={5} empty="Todavía no hay visitas." />
      <Ranking title="Países" rows={report.top("country")} name={showCountry} limit={5} empty="Todavía no hay visitas." />
    </div>
    <div className="grid gap-x-16 xl:grid-cols-2">
      <Block title="Últimas altas" text={devices && `${showNumber(devices.week)} PC han usado la aplicación con cuenta esta semana y ${showNumber(devices.month)} este mes.`} side={<Link href={url("/cuentas")} className={smallButton}>Ver todas</Link>}>{people.rows.length ? <ul>{people.rows.map((person) => <li key={person.id} className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-white/10 py-2.5 first:border-0"><Link href={url(`/cuentas/${person.id}`)} className="enlace min-w-0 font-semibold break-all underline underline-offset-4">{person.email}</Link><span className="text-gris">{showMoment(person.createdAt)}</span></li>)}</ul> : <Empty>Todavía no hay cuentas.</Empty>}</Block>
      <Block title="Lo último que has hecho" side={<Link href={`${url("/estado")}#registro`} className={smallButton}>Ver el registro</Link>}>{history.length ? <ul>{history.map((item) => <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-white/10 py-2.5 first:border-0"><span>{auditNames[item.action as keyof typeof auditNames] ?? item.action}</span><span className="text-gris">{showMoment(item.createdAt)}</span></li>)}</ul> : <Empty>Aquí queda lo que cambies desde el panel.</Empty>}</Block>
    </div>
    <a href={`/api/admin/exportar?que=dias&dias=${range}`} download className={smallButton}>Descargar los días en CSV</a>
  </>;
}
const sourceName = (label: string) => (label === "directo" ? "Directo o desconocido" : label);

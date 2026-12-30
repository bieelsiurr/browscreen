import type { Metadata } from "next";
import { DayChart } from "@/features/admin/DayChart";
import { Block, Delta, Empty, Head, Hours, Ranking, Table } from "@/features/admin/parts";
import { readPeriod, type Query } from "@/features/admin/period";
import { deviceNames, languageNames, showCountry, showNumber, showPage, showShare, showTime } from "@/features/admin/show";
import { requireAdmin } from "@/server/auth/viewer";
import type { Row } from "@/server/stats/report";

export const metadata: Metadata = { title: "Visitas" };

export default async function VisitsPage({ searchParams }: { searchParams: Promise<Query> }) {
  await requireAdmin();
  const period = readPeriod(await searchParams), report = await period.load(), { days, earlier } = report;
  const count = (rows: Row[]) => new Map(rows.map((row) => [row.label, row.count])), entries = count(report.top("entry")), left = count(report.top("left")), stay = count(report.top("stay")), end = count(report.top("end"));
  const points = (key: "entries" | "visits") => days.map((day, i) => ({ day: day.day, value: day[key], before: earlier[i][key] })), pages = report.top("visit").filter((row) => row.count);
  return <>
    <Head title="Visitas" text="Una visita es una llegada desde fuera de la web. La misma persona puede contar varias veces, porque no se la identifica." period={period} path="/visitas" />
    <DayChart key={`${period.range}${period.example}`} title="Por día" series={[{ name: "Visitas", unit: ["visita", "visitas"], points: points("entries") }, { name: "Páginas", unit: ["página vista", "páginas vistas"], points: points("visits") }]} />
    <div className="mt-10"><Block title="Páginas" text="El tiempo es la media con la página a la vista. Las guías suman los dos idiomas.">{pages.length ? <Table label="Páginas" heads={["Página", "Vistas", "Cambio", "Entran por ella", "Tiempo", "Llegan al final"]} rows={pages.map((row) => { const gone = left.get(row.label) ?? 0; return { key: row.label, cells: [showPage(row.label), <strong key="n">{showNumber(row.count)}</strong>, <Delta key="d" now={row.count} before={row.before} />, showNumber(entries.get(row.label) ?? 0), gone ? showTime((stay.get(row.label) ?? 0) / gone) : "—", showShare(end.get(row.label) ?? 0, gone)] }; })} /> : <Empty>Todavía no hay visitas.</Empty>}</Block></div>
    <div className="grid gap-x-16 gap-y-10 border-t border-white/12 py-9 md:grid-cols-2">
      <Ranking title="De dónde vienen" rows={report.top("source")} name={(label) => (label === "directo" ? "Directo o desconocido" : label)} empty="Todavía no hay visitas." />
      <Ranking title="Campañas" rows={report.top("campaign")} empty="Nadie ha llegado con un enlace de campaña. Para medir uno, añade ?utm_source=reddit&utm_campaign=lanzamiento al enlace que publiques." />
    </div>
    <div className="grid gap-x-16 gap-y-10 border-t border-white/12 py-9 md:grid-cols-2 2xl:grid-cols-3">
      <Ranking title="Países" rows={report.top("country")} name={showCountry} empty="Todavía no hay visitas." />
      <Ranking title="Dispositivos" rows={report.top("device")} name={(label) => deviceNames[label] ?? label} empty="Todavía no hay visitas." />
      <Ranking title="Navegadores" rows={report.top("browser")} empty="Todavía no hay visitas." />
      <Ranking title="Sistemas" rows={report.top("system")} empty="Todavía no hay visitas." />
      <Ranking title="Idioma de la página" rows={report.top("language")} name={(label) => languageNames[label] ?? label} empty="Todavía no hay visitas." />
    </div>
    <Block title="Cuándo" text="Páginas vistas por día y hora, en hora de Madrid."><Hours rows={report.top("hour")} /></Block>
    <Block title="Todos los días">
      <details><summary className="inline-flex min-h-11 items-center font-semibold text-neon">Ver los días en una tabla</summary><div className="mt-3"><Table label="Datos por día" heads={["Día", "Visitas", "Páginas vistas", "Descargas", "Altas"]} rows={days.toReversed().map((day) => ({ key: day.day, cells: [day.day, showNumber(day.entries), showNumber(day.visits), showNumber(day.downloads), showNumber(day.signups)] }))} /></div></details>
    </Block>
  </>;
}

import type { Metadata } from "next";
import { LuCircleCheck, LuCircleX, LuTriangleAlert } from "react-icons/lu";
import { site } from "@/config/site";
import { Mute } from "@/features/admin/Mute";
import { Block, Empty, Facts, Head, Ranking, Table } from "@/features/admin/parts";
import { readPeriod, type Query } from "@/features/admin/period";
import { deviceNames, showMoment, showNumber, showShare } from "@/features/admin/show";
import { auditNames, getAudit } from "@/server/admin/audit";
import { pingDb, publishing, services, type Check } from "@/server/admin/health";
import { requireAdmin } from "@/server/auth/viewer";
import type { Row } from "@/server/stats/report";

export const metadata: Metadata = { title: "Estado" };
const speed = { LCP: "Sale lo principal", INP: "Responde al pulsar", CLS: "No se mueve al cargar", FCP: "Sale lo primero", TTFB: "Contesta el servidor" };

export default async function HealthPage({ searchParams }: { searchParams: Promise<Query> }) {
  await requireAdmin();
  const period = readPeriod(await searchParams), [report, ping, history, opening] = await Promise.all([period.load(), pingDb(), getAudit(), publishing()]), errors = report.top("error"), lost = report.top("missing"), sum = (rows: Row[], key: "count" | "before" = "count") => rows.reduce((all, row) => all + row[key], 0);
  const vitals = report.top("vital"), rate = (name: string, device?: string) => { const rows = vitals.filter((row) => row.label.startsWith(`${name} ${device ?? ""}`)); return { all: sum(rows), good: sum(rows.filter((row) => row.label.endsWith(" good"))) }; };
  const main = (["LCP", "INP", "CLS"] as const).map((name) => rate(name)), measured = main.filter((item) => item.all > 0), worst = measured.length ? Math.min(...measured.map((item) => item.good / item.all)) : null;
  const used = Object.keys(deviceNames).filter((device) => vitals.some((row) => row.label.split(" ")[1] === device));
  return <>
    <Head title="Estado" text="Si la web funciona, va rápida y qué falta por activar." period={period} path="/estado" />
    <Facts items={[
      { label: "Base de datos", value: ping === null ? "No responde" : `${showNumber(ping)} ms` },
      { label: "Rapidez real", value: worst === null ? "—" : worst >= 0.75 ? "Buena" : worst >= 0.5 ? "Mejorable" : "Mala", note: worst === null ? "Sin medidas todavía" : "Google pide un 75 % de cargas buenas" },
      { label: "Errores en la web", value: showNumber(sum(errors)), now: sum(errors), before: sum(errors, "before"), good: "down" },
      { label: "Direcciones rotas", value: showNumber(sum(lost)), now: sum(lost), before: sum(lost, "before"), good: "down" },
    ]} />
    <div className="pt-10"><Block title="Rapidez" text="Qué parte de las cargas son buenas según Google, medido en los navegadores de quienes visitan la web.">{used.length ? <Table label="Rapidez" heads={["Medida", ...used.map((device) => deviceNames[device]), "Todos"]} rows={Object.entries(speed).map(([name, text]) => ({ key: name, cells: [<span key="n">{text} <span className="text-gris">{name}</span></span>, ...used.map((device) => { const value = rate(name, `${device} `); return showShare(value.good, value.all); }), <Verdict key="v" {...rate(name)} />] }))} /> : <Empty>Todavía no hay medidas.</Empty>}</Block></div>
    <div className="grid gap-x-16 gap-y-10 border-t border-white/12 py-9 xl:grid-cols-2"><Ranking title="Errores" rows={errors} empty="Ninguno." /><Ranking title="Direcciones que no existen" rows={lost} empty="Nadie ha llegado a una página que no existe." /></div>
    <div className="grid gap-x-16 xl:grid-cols-2">
      <Block id="abrir" title="Para abrir la web" text={opening.at(-1)!.ok ? "Está abierta al público." : "Está cerrada al público."}><Checks items={opening} /></Block>
      <Block title="Servicios" text={`Versión anunciada en la web: ${site.release.version}.`}><Checks items={services()} /></Block>
    </div>
    <Block title="Tus propias visitas"><Mute /></Block>
    <Block id="registro" title="Registro" text="Lo que se ha hecho desde este panel. Se borra a los dos años.">{history.length ? <Table label="Registro" heads={["Qué", "Cuenta", "Cuándo"]} rows={history.map((item) => ({ key: item.id, cells: [<span key="q">{auditNames[item.action as keyof typeof auditNames] ?? item.action}{item.detail && <span className="text-gris"> · {item.detail}</span>}</span>, item.email ?? (["gift", "ungift", "signout"].includes(item.action) ? "Cuenta borrada" : "—"), showMoment(item.createdAt)] }))} /> : <Empty>Todavía no hay nada.</Empty>}</Block>
  </>;
}
function Verdict({ all, good }: { all: number; good: number }) {
  if (!all) return "—";
  const part = good / all, [Icon, color, text] = part >= 0.75 ? [LuCircleCheck, "text-neon", "Bien"] as const : part >= 0.5 ? [LuTriangleAlert, "text-[#ffd479]", "Mejorable"] as const : [LuCircleX, "text-[#ffb3a8]", "Mal"] as const;
  return <span className="inline-flex items-center gap-2"><Icon aria-hidden="true" className={color} />{showShare(good, all)} · {text}</span>;
}
const Checks = ({ items }: { items: Check[] }) => <ul className="grid gap-4">{items.map(({ ok, name, help }) => <li key={name} className="flex gap-3">{ok ? <LuCircleCheck aria-hidden="true" className="mt-1 shrink-0 text-neon" /> : <LuTriangleAlert aria-hidden="true" className="mt-1 shrink-0 text-[#ffd479]" />}<div><p className="font-semibold">{name}<span className="text-gris"> · {ok ? "Listo" : "Pendiente"}</span></p>{!ok && <p className="text-gris">{help}</p>}</div></li>)}</ul>;

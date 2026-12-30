import type { Metadata } from "next";
import { actions } from "@/config/actions";
import { Block, Facts, Funnel, Head, Ranking } from "@/features/admin/parts";
import { readPeriod, type Query } from "@/features/admin/period";
import { showNumber, showShare } from "@/features/admin/show";
import { texts } from "@/i18n";
import { requireAdmin } from "@/server/auth/viewer";

export const metadata: Metadata = { title: "Qué hacen" };

export default async function UsePage({ searchParams }: { searchParams: Promise<Query> }) {
  await requireAdmin();
  const period = readPeriod(await searchParams), report = await period.load(), done = report.top("action"), questions = texts("es").toys.ask.items;
  const sum = (test: (name: string) => boolean, key: "count" | "before" = "count") => done.filter((row) => test(row.label)).reduce((all, row) => all + row[key], 0), is = (name: string) => (label: string) => label === name;
  const guide = (label: string) => label.startsWith("guia-");
  const wants = (label: string) => guide(label) || (label.startsWith("descargar-") && label !== "descargar-instalador"), asked = (label: string) => label.startsWith("duda-"), { entries } = report.totals;
  const fact = (label: string, test: (name: string) => boolean) => ({ label, value: showNumber(sum(test)), now: sum(test), before: sum(test, "before"), note: entries > 0 && <span>{showShare(sum(test), entries)} de las visitas</span> });
  return <>
    <Head title="Qué hacen" text="Lo que se pulsa en la web pública. Son totales: no se sabe quién pulsó cada cosa." period={period} path="/uso" />
    <Facts items={[fact("Pulsan Descargar", wants), fact("Se envían el enlace al PC", is("compartir")), fact("Empiezan el ensayo", is("ensayo-empezado")), fact("Abren una duda", asked)]} />
    <div className="grid gap-x-16 gap-y-10 py-10 xl:grid-cols-2">
      <Ranking title="Botones" rows={done.filter((row) => !asked(row.label) && !guide(row.label))} name={(label) => actions[label] ?? label} limit={12} empty="Todavía no se ha pulsado nada." />
      <Ranking title="Clics en Descargar por guía" rows={done.filter((row) => guide(row.label))} name={(label) => actions[label]?.replace("Descargar desde ", "") ?? label} limit={13} empty="Todavía no hay clics desde las guías." />
      <Ranking title="Dudas que abren" rows={done.filter((row) => asked(row.label))} name={(label) => questions[Number(label.slice(5))]?.q ?? actions[label] ?? label} empty="Nadie ha abierto una duda." />
    </div>
    <div className="grid gap-x-16 xl:grid-cols-2">
      <Block title="Ensayo de instalación" text="Cuántos empiezan y cuántos llegan al final."><Funnel steps={[{ label: "Visitas", count: entries }, { label: "Empiezan el ensayo", count: sum(is("ensayo-empezado")) }, { label: "Lo terminan", count: sum(is("ensayo-terminado")) }]} /></Block>
      <section className="border-t border-white/12 py-9"><Ranking title="Descargas por versión" rows={report.top("download")} empty="Todavía no hay descargas." /></section>
    </div>
  </>;
}

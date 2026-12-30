import type { Metadata } from "next";
import { LuCircleCheck, LuExternalLink, LuTriangleAlert } from "react-icons/lu";
import { Block, Empty, Facts, Head, Ranking, smallButton, Table } from "@/features/admin/parts";
import { readPeriod, type Query } from "@/features/admin/period";
import { showNumber, showPage, showShare } from "@/features/admin/show";
import { isLive } from "@/server/admin/live";
import { requireAdmin } from "@/server/auth/viewer";
import { assistants, checkPages, engines } from "@/server/seo";

export const metadata: Metadata = { title: "Buscadores" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Query> }) {
  await requireAdmin();
  const period = readPeriod(await searchParams), [report, live] = await Promise.all([period.load(), isLive()]), pages = checkPages(), wrong = pages.filter((page) => page.problems.length), sources = report.top("source"), { entries } = report.totals;
  const smart = sources.filter((row) => assistants.test(row.label)), search = sources.filter((row) => engines.test(row.label) && !assistants.test(row.label)), sum = (rows: typeof sources, key: "count" | "before") => rows.reduce((all, row) => all + row[key], 0);
  const steps = [
    { ok: live, text: "La web está abierta y permite que la indexen", help: "Mientras esté cerrada, ningún buscador puede verla." },
    // Los dio de alta el titular el 27 de diciembre de 2026.
    { ok: true, text: "Google Search Console verificado", href: "https://search.google.com/search-console" },
    { ok: true, text: "Bing Webmaster Tools verificado", href: "https://www.bing.com/webmasters" },
  ];
  return <>
    <Head title="Buscadores" text="Cómo está preparada la web para Google, Bing y los asistentes de IA, y cuántas visitas traen." period={period} path="/buscadores" />
    <Facts items={[
      { label: "Visitas desde buscadores", value: showNumber(sum(search, "count")), now: sum(search, "count"), before: sum(search, "before"), note: entries > 0 && <span>{showShare(sum(search, "count"), entries)} del total</span> },
      { label: "Desde asistentes de IA", value: showNumber(sum(smart, "count")), now: sum(smart, "count"), before: sum(smart, "before") },
      { label: "Páginas en el sitemap", value: showNumber(pages.length), note: "En dos idiomas" },
      { label: "Páginas por mejorar", value: showNumber(wrong.length), note: wrong.length ? "Detalle abajo" : "Títulos y descripciones bien" },
    ]} />
    <div className="grid gap-x-16 pt-10 xl:grid-cols-2">
      <Block title="Para que te encuentren"><ul className="grid gap-5">{steps.map((step) => <li key={step.text} className="flex gap-3">{step.ok ? <LuCircleCheck aria-hidden="true" className="mt-1 shrink-0 text-neon" /> : <LuTriangleAlert aria-hidden="true" className="mt-1 shrink-0 text-[#ffd479]" />}<div><p className="font-semibold">{step.text}<span className="text-gris">{step.ok ? " · Hecho" : " · Pendiente"}</span></p>{!step.ok && <p className="mt-1 text-gris">{step.help}</p>}{step.href && <a href={step.href} target="_blank" rel="noreferrer" className="enlace inline-flex min-h-11 items-center gap-2 font-semibold text-neon">Abrir<LuExternalLink aria-hidden="true" /></a>}</div></li>)}</ul></Block>
      <section className="border-t border-white/12 py-9"><Ranking title="Qué buscador las trae" rows={[...search, ...smart]} empty="Todavía no llega nadie desde un buscador." /></section>
    </div>
    <Block title="Cómo se ve cada página" text="Es el texto que Google puede enseñar. Las palabras que la gente ha buscado solo las da Search Console." side={<a href="/sitemap.xml" target="_blank" className={smallButton}>Ver el sitemap<LuExternalLink aria-hidden="true" /></a>}>
      {wrong.length > 0 && <ul className="mb-8 grid gap-3">{wrong.map((page) => <li key={page.locale + page.path} className="flex gap-3"><LuTriangleAlert aria-hidden="true" className="mt-1 shrink-0 text-[#ffd479]" /><span><strong>/{page.locale}{page.path}</strong><span className="block text-gris">{page.problems.join(". ")}.</span></span></li>)}</ul>}
      {pages.length ? <Table label="Páginas para buscadores" heads={["Página", "Idioma", "Título", "Descripción", "Estado"]} rows={pages.map((page) => ({ key: page.locale + page.path, cells: [<span key="p" className="block max-w-[36rem] min-w-[18rem]"><a href={`/${page.locale}${page.path}`} target="_blank" className="enlace font-semibold underline underline-offset-4">{page.title}</a><span className="mt-1 block text-[0.9375rem] whitespace-normal text-gris">{page.description}</span><span className="sr-only">{showPage(page.page)}</span></span>, page.locale === "es" ? "Español" : "Inglés", `${page.title.length} letras`, `${page.description.length} letras`, page.problems.length ? "Por mejorar" : "Bien"] }))} /> : <Empty>No hay páginas.</Empty>}
    </Block>
  </>;
}

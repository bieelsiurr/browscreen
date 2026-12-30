import type { Metadata } from "next";
import Link from "next/link";
import { LuSearch } from "react-icons/lu";
import { buttonClass, pillClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Section";
import { Empty, Head, smallButton } from "@/features/admin/parts";
import { one, readPeriod, type Query } from "@/features/admin/period";
import { showDay, showNumber } from "@/features/admin/show";
import { texts } from "@/i18n";
import { findAccounts, groups, type Group } from "@/server/admin/people";

export const metadata: Metadata = { title: "Cuentas" };

export default async function AccountsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams, search = one(query.buscar), page = Math.min(10_000, Math.max(1, Math.trunc(Number(query.pagina)) || 1)), group = (Object.keys(groups) as Group[]).find((item) => item === query.grupo) ?? "todas";
  const people = await findAccounts(search, page, group), roles = texts("es").account.roles, period = readPeriod(query), url = (change: Record<string, string | number>) => period.url("/cuentas", { grupo: group === "todas" ? "" : group, buscar: search, ...change });
  return <>
    <Head title="Cuentas" text={`${showNumber(people.total)} ${people.total === 1 ? "cuenta" : "cuentas"}${group !== "todas" || search ? " con este filtro" : " en total"}.`}><a href="/api/admin/exportar?que=cuentas" download className={smallButton}>Descargar en CSV</a></Head>
    <div data-fijo className="flex flex-wrap items-center justify-between gap-5">
      <nav aria-label="Qué cuentas" className="flex flex-wrap gap-2">{(Object.keys(groups) as Group[]).map((item) => <Link key={item} href={url({ grupo: item === "todas" ? "" : item })} aria-current={item === group ? "true" : undefined} className={pillClass(item === group)}>{groups[item]}</Link>)}</nav>
      <form className="flex w-full max-w-[30rem] gap-3" action="/es/admin/cuentas">{group !== "todas" && <input type="hidden" name="grupo" value={group} />}<input key={search} type="search" name="buscar" defaultValue={search} aria-label="Buscar por correo o nombre" placeholder="Correo o nombre" className={inputClass} /><button aria-label="Buscar" className={buttonClass("ghost")}><LuSearch aria-hidden="true" /></button></form>
    </div>
    <section id="cuentas" className="mt-6">
      <div className="hidden items-center gap-x-6 py-2 text-xs text-gris lg:grid lg:grid-cols-[minmax(0,1fr)_9rem_4.5rem_8rem]"><span>Cuenta</span><span>Alta</span><span>Equipos</span><span>Acceso</span></div>
      {people.rows.length ? <ul>{people.rows.map((person) => <li key={person.id} className="grid items-center gap-x-6 gap-y-2 border-t border-white/10 py-3 lg:grid-cols-[minmax(0,1fr)_9rem_4.5rem_8rem]">
        <span className="min-w-0 break-words"><Link href={period.url(`/cuentas/${person.id}`)} className="enlace font-medium hover:underline">{person.email}</Link>{person.name && <span className="text-gris"> · {person.name}</span>}</span>
        <span className="text-gris">{showDay(person.createdAt)}</span><span className="text-gris">{person.devices ? `${person.devices} PC` : ""}</span>
        <span className={person.role === "user" ? "text-gris" : "font-bold text-neon"}>{roles[person.role]}</span>
      </li>)}</ul> : <Empty>No hay cuentas que coincidan.</Empty>}
      {(page > 1 || people.more) && <nav aria-label="Páginas de cuentas" className="mt-6 flex gap-2">{page > 1 && <Link href={url({ pagina: page - 1 })} className={pillClass(false)}>Anteriores</Link>}{people.more && <Link href={url({ pagina: page + 1 })} className={pillClass(false)}>Siguientes</Link>}</nav>}
    </section>
  </>;
}

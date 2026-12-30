import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LuArrowLeft } from "react-icons/lu";
import { closeSessions } from "@/features/admin/actions";
import { Press } from "@/features/admin/Press";
import { Block, Empty, Facts, Head, smallButton, Table } from "@/features/admin/parts";
import { readPeriod, type Query } from "@/features/admin/period";
import { showDay, showMoment, showNumber } from "@/features/admin/show";
import { texts } from "@/i18n";
import { getPerson } from "@/server/admin/people";

export const metadata: Metadata = { title: "Ficha" };

export default async function PersonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Query> }) {
  const query = await searchParams, person = await getPerson(decodeURIComponent((await params).id)), { url } = readPeriod(query);
  if (!person) notFound();
  const last = person.sessions.last;
  return <>
    <Link href={url("/cuentas")} className="enlace mb-4 inline-flex min-h-11 items-center gap-2 text-gris"><LuArrowLeft aria-hidden="true" />Todas las cuentas</Link>
    <Head title={person.name || person.email} text={<>{person.name && <><a href={`mailto:${encodeURIComponent(person.email)}`} className="enlace break-all underline underline-offset-4">{person.email}</a> · </>}Cuenta creada el {showDay(person.createdAt)}</>}>
      <div className="flex flex-wrap gap-2">
        {person.sessions.total > 0 && person.role !== "admin" && <form action={closeSessions}><input type="hidden" name="id" value={person.id} /><Press className={smallButton}>Cerrar sus sesiones</Press></form>}
      </div>
    </Head>
    {query.aviso === "sesiones" && <p role="status" className="mb-8 border-l-3 border-neon pl-4 font-semibold text-neon">Sesiones cerradas. Podrá volver a entrar con su correo.</p>}
    <Facts items={[
      { label: "Rol", value: texts("es").account.roles[person.role] },
      { label: "Sesiones en la web", value: showNumber(person.sessions.total), note: last ? `Última actividad: ${showDay(new Date(last))}` : "Ninguna abierta" },
      { label: "Dos pasos", value: person.twoFactor ? "Activados" : "Sin activar" },
    ]} />
    <div className="grid gap-x-16 pt-10 xl:grid-cols-2">
      <Block title="Sus PC" text="Equipos con la aplicación y esta cuenta.">{person.machines.length ? <Table label="Sus PC" heads={["Nombre", "Desde", "Última señal"]} rows={person.machines.map((item) => ({ key: item.id, cells: [item.name, showDay(item.createdAt), showMoment(item.seenAt)] }))} /> : <Empty>No ha entrado desde la aplicación.</Empty>}</Block>
      <Block title="Informes con su correo">{person.reports.length ? <ul>{person.reports.map((item) => <li key={item.id} className="border-t border-white/10 py-3 first:border-0 first:pt-0"><p className="text-[0.9375rem] text-gris">{showMoment(item.createdAt)} · {item.closedAt ? "Resuelto" : "Abierto"}</p><p className="mt-1 line-clamp-3 break-words">{item.message}</p></li>)}</ul> : <Empty>No ha enviado ninguno.</Empty>}</Block>
    </div>
  </>;
}

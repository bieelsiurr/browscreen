"use client";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LuMenu, LuX, LuUserRound, LuActivity, LuChartColumn, LuLayoutDashboard, LuMessageSquareWarning, LuMousePointerClick, LuSearch, LuUsers } from "react-icons/lu";

export type NavProps = { reports: number };
/** Nombre de cada sección, también para el esqueleto. */
export const sections: Record<string, string> = { "/": "Resumen", "/visitas": "Visitas", "/uso": "Qué hacen", "/buscadores": "Buscadores", "/cuentas": "Cuentas", "/informes": "Informes", "/estado": "Estado" };

/** Barra lateral con acceso a las cuentas. `here` es la sección pulsada, aunque todavía no haya cargado. */
export function Nav({ reports, here: path }: NavProps & { here: string }) {
  const query = useSearchParams(), [open, setOpen] = useState(false);
  const keep = new URLSearchParams([...query].filter(([key]) => key === "dias" || key === "datos")).toString();
  const items = [
    { to: "", label: "Resumen", icon: LuLayoutDashboard }, { to: "/visitas", label: "Visitas", icon: LuChartColumn }, { to: "/uso", label: "Qué hacen", icon: LuMousePointerClick },
    { to: "/buscadores", label: "Buscadores", icon: LuSearch }, { to: "/cuentas", label: "Cuentas", icon: LuUsers },
    { to: "/informes", label: "Informes", icon: LuMessageSquareWarning, count: reports }, { to: "/estado", label: "Estado", icon: LuActivity },
  ];

  const groups = [
    ["", [""]], ["Analítica", ["/visitas", "/uso", "/buscadores"]],
    ["Gestión", ["/cuentas"]], ["Soporte y sistema", ["/informes", "/estado"]]
  ] as const;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !(e.target as HTMLElement)?.closest("input,textarea,select,[contenteditable]")) {
        e.preventDefault();
        if (matchMedia("(max-width:900px)").matches) setOpen(true);
        requestAnimationFrame(() => document.querySelector<HTMLInputElement>(".admin-search input")?.focus());
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  return <aside className="admin-side">
    <div className="admin-brand"><Link href="/es/admin" onClick={() => setOpen(false)}><Image src="/brand/marca.svg" alt="" width={26} height={26} /><span>browscreen <small>Admin</small></span></Link>
      <button aria-controls="admin-links" aria-expanded={open} aria-label="Menú de administración" onClick={() => setOpen(!open)}>{open ? <LuX /> : <LuMenu />}</button>
    </div>
    <nav id="admin-links" aria-label="Administración" data-open={open}>
      <form action="/es/admin/cuentas" className="admin-search" onSubmit={() => setOpen(false)}><LuSearch aria-hidden="true"/><input type="search" name="buscar" className="campo" aria-label="Buscar cuentas" placeholder="Buscar cuentas" /><kbd>/</kbd></form>
      {groups.map(([group, paths]) => {
        const links = items.filter(item => paths.some(p => p === item.to)).map(({to,label,icon: Icon,count}) => {
          const href = "/es/admin" + to, on = path === href || (!!to && path.startsWith(href + "/"));
          return <Link key={href} href={keep ? href + "?" + keep : href} prefetch={false} aria-current={on ? "page" : undefined} onClick={() => setOpen(false)}>
            <Icon aria-hidden="true"/>{label}{!!count && <b>{count}<span className="sr-only"> pendientes</span></b>}
          </Link>;
        });
        return links.length > 0 && <div key={group} role="group" aria-label={group || undefined} className="admin-group">{group && <p aria-hidden="true">{group}</p>}{links}</div>;
      })}
      <Link href="/es/cuenta" className="admin-profile"><LuUserRound aria-hidden="true"/>Mi cuenta</Link>
    </nav>
  </aside>;
}

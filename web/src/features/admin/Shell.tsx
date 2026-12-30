"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { Nav, sections, type NavProps } from "./Nav";

const base = "/es/admin", lists = ["/cuentas", "/informes"];
const Bar = ({ className }: { className: string }) => <span className={`hueso ${className}`} />;
/** Hueco con la forma de lo que va a salir. */
function Skeleton({ list, label }: { list: boolean; label?: string }) {
  return (
    <div className="admin-esqueleto" aria-hidden="true">
      {label && <div className="admin-head"><div><h1>{label}</h1><Bar className="mt-2 h-3 w-60" /></div></div>}
      {!list && <><div className="grid grid-cols-2 gap-6 rounded-[10px] border border-white/10 bg-[#151515] p-[18px] xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="grid gap-3"><Bar className="h-3 w-20" /><Bar className="h-6 w-14" /><Bar className="h-3 w-24" /></div>)}</div><Bar className="mt-5 h-56 w-full" /></>}
      <div className="mt-5">{[52, 38, 60, 44, 56, 40].map((width, i) => <div key={i} className="flex items-center justify-between gap-6 border-t border-white/10 py-4"><span className="hueso h-3.5" style={{ width: `${width}%` }} /><Bar className="h-3.5 w-16" /></div>)}</div>
    </div>
  );
}

/** Marco del panel. Lo pulsado se marca en el acto y, si los datos tardan, sale el esqueleto en su sitio. */
export function Shell({ children, ...nav }: NavProps & { children: ReactNode }) {
  const path = usePathname(), router = useRouter(), [moving, start] = useTransition(), [to, setTo] = useState(""), [slow, setSlow] = useState(false), pressed = useRef<HTMLElement | null>(null);
  const go = (url: URL, node?: HTMLElement) => {
    delete pressed.current?.dataset.pulsado; pressed.current = node ?? null; if (node) node.dataset.pulsado = "";
    setTo(url.pathname); start(() => router.push(url.pathname + url.search + url.hash));
  };
  const click = (event: MouseEvent) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.target || link.hasAttribute("download")) return;
    const url = new URL(link.href); if (url.origin !== location.origin || !`${url.pathname}/`.startsWith(`${base}/`)) return;
    event.preventDefault(); go(url, link); // Link de Next no actúa si el clic ya está atendido.
  };
  const search = (event: FormEvent) => {
    const form = event.target as HTMLFormElement, action = form.getAttribute("action"); if (!action?.startsWith(base)) return;
    event.preventDefault(); const url = new URL(action, location.origin);
    for (const [key, value] of new FormData(form)) if (typeof value === "string" && value.trim()) url.searchParams.set(key, value.trim());
    go(url);
  };
  useEffect(() => {
    if (!moving) { delete pressed.current?.dataset.pulsado; pressed.current = null; return; }
    const wait = setTimeout(() => setSlow(true), 120);
    return () => { clearTimeout(wait); setSlow(false); };
  }, [moving, to]);
  const here = moving ? to : path, section = here.slice(base.length), label = sections[`/${section.split("/")[1] ?? ""}`] ?? "", same = to === path;
  return (
    <div data-admin onClickCapture={click} onSubmit={search}>
      <Nav {...nav} here={here} />
      <div className="admin-content" aria-busy={moving} data-cargando={moving && slow ? (same ? "igual" : "otra") : undefined}>
        <p role="status" className="sr-only">{moving && slow ? `Cargando ${label}` : ""}</p>
        {children}
        {moving && slow && <Skeleton list={lists.includes(section)} label={same ? undefined : label} />}
      </div>
    </div>
  );
}

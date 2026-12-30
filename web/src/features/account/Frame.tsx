import type { ReactNode } from "react";
import { Turn } from "@/components/ui/Turn";
import { Greeter } from "@/features/toys/Greeter";
import type { Guest } from "@/features/toys/Band";

/* Páginas privadas con el aspecto de la aplicación: carbón y paneles centrados. Las anchas van bajo los botones de (panel)/layout.tsx. */
type FrameProps = { title: ReactNode; intro?: ReactNode; guest?: Guest; wide?: boolean; children?: ReactNode };
export function Frame({ title, intro, guest, wide = false, children }: FrameProps) {
  return (
    <Turn><div data-estrecha={wide ? undefined : ""} className={`mx-auto flex w-[calc(100%-2.25rem)] flex-1 flex-col pb-14 ${wide ? "max-w-[60rem]" : "max-w-[31rem] justify-center pt-24"}`}>
      {guest && <Greeter {...guest} />}
      <div className="text-center"><h1 className="text-[clamp(1.875rem,3vw,2.5rem)] break-words">{title}</h1>{intro && <p className="mx-auto mt-3 max-w-[46ch] text-[1.0625rem] text-gris">{intro}</p>}</div>
      {children && <div className="mt-8 grid gap-5">{children}</div>}
    </div></Turn>
  );
}

export function Panel({ title, text, tag, id, children, className = "" }: { title?: string; text?: string; tag?: ReactNode; id?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`min-w-0 scroll-mt-24 rounded-3xl border border-menta/14 bg-panel p-[clamp(1.25rem,2.6vw,1.75rem)] ${className}`}>
      {title && <div className="mb-5"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl">{title}</h2>{tag}</div>{text && <p className="mt-1.5 max-w-[62ch] text-gris">{text}</p>}</div>}
      {children}
    </section>
  );
}

/** Fila de ajuste: qué es a la izquierda, qué se puede hacer a la derecha. */
export function Row({ icon, title, text, children }: { icon?: ReactNode; title: ReactNode; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-white/8 py-4 first:border-0 first:pt-0 last:pb-0">
      {icon && <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/6 text-lg text-menta">{icon}</span>}
      <div className="min-w-0 flex-1 basis-52"><p className="font-semibold break-words">{title}</p>{text && <p className="text-[0.9375rem] text-gris">{text}</p>}</div>
      {children}
    </div>
  );
}
const tags = { on: "bg-abeto text-menta", off: "bg-white/8 text-gris", admin: "bg-[#ff9c93] text-[#3f0a06]" };
export const Tag = ({ children, on = true, look = on ? "on" : "off" }: { children: ReactNode; on?: boolean; look?: keyof typeof tags }) => <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${tags[look]}`}>{children}</span>;
export const Notice = ({ children, bad = false }: { children: ReactNode; bad?: boolean }) => <p role="status" className={`rounded-2xl px-5 py-3.5 text-center font-semibold ${bad ? "bg-[#4a1710] text-[#ffcec8]" : "bg-abeto text-menta"}`}>{children}</p>;

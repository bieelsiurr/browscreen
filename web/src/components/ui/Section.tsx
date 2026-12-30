import type { ReactNode } from "react";

/** Bloque de las páginas privadas: título a la izquierda, contenido a la derecha y una línea fina. */
export function Section({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-16 gap-y-6 border-t border-white/12 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div><h2 className="text-3xl">{title}</h2>{text && <p className="mt-3 max-w-[42ch] text-suave">{text}</p>}</div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
export const inputClass = "campo";

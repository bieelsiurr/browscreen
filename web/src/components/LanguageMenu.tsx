"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { LuCheck, LuLanguages } from "react-icons/lu";
import { useDismiss } from "@/components/ui/useDismiss";
import { locales, type Locale } from "@/i18n/config";
import { languagePath } from "@/i18n/languagePath";

const names: Record<Locale, string> = { es: "Español", en: "English" };

/** Botón redondo con la lista de idiomas. En el pie se abre hacia arriba. */
export function LanguageMenu({ locale, label, className, up = false }: { locale: Locale; label: string; className: string; up?: boolean }) {
  const path = usePathname(), router = useRouter(), id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useDismiss(root, open, setOpen);
  return (
    <div ref={root} className="relative select-none">
      <button type="button" className={className} aria-label={label} title={label} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <LuLanguages aria-hidden="true" />
      </button>
      {/* Siempre en el HTML, para que los buscadores encuentren el otro idioma. */}
      <ul id={id} className={`absolute z-10 w-44 rounded-2xl border border-white/15 bg-[#101415] p-1.5 text-white shadow-xl transition-[opacity,translate,visibility] duration-200 ${up ? "bottom-full left-0 mb-2" : "right-0 top-full mt-2"} ${open ? "" : `invisible opacity-0 ${up ? "translate-y-1" : "-translate-y-1"}`}`}>
        {locales.map((item) => (
          <li key={item}>
            <Link href={languagePath(path, item)} hrefLang={item} lang={item} prefetch={false} data-cuenta={item === locale ? undefined : `idioma-${item}`} aria-current={item === locale ? "true" : undefined}
              className="press flex min-h-11 items-center justify-between rounded-xl px-3 text-[0.9375rem] font-semibold hover:bg-white/10"
              onNavigate={(event) => {
                setOpen(false);
                if (item === locale) { event.preventDefault(); return; }
                // Leer al pulsar para conservar el apartado sin precargar enlaces de un solo uso.
                const { search, hash } = window.location;
                if (!search && !hash) return;
                event.preventDefault();
                router.push(languagePath(path, item, search, hash));
              }}>
              {names[item]}{item === locale && <LuCheck aria-hidden="true" className="text-neon" />}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

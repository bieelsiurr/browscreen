import Link from "next/link";
import { LuGauge, LuGlobe, LuMonitorX, LuMousePointerClick, LuShieldAlert, LuVolumeX } from "react-icons/lu";
import type { Locale } from "@/i18n/config";
import { routes, href } from "@/i18n/languagePath";

const copy = {
  es: {
    title: "¿Qué te pasa?",
    problems: ["En la tele no se abre la página", "Windows pregunta por el cortafuegos", "El sonido va con retraso", "La imagen va a tirones", "El mando no responde", "Windows no detecta el monitor"],
    test: "¿No sabes si tu tele sirve?", how: "Abre esta dirección en ella y te lo dirá:",
  },
  en: {
    title: "What’s going wrong?",
    problems: ["The page won’t open on the TV", "Windows asks about the firewall", "The sound is late", "The picture stutters", "The remote doesn’t respond", "Windows doesn’t detect the monitor"],
    test: "Not sure your TV will work?", how: "Open this address on it and it will tell you:",
  },
};
const icons = [LuGlobe, LuShieldAlert, LuVolumeX, LuGauge, LuMousePointerClick, LuMonitorX];

/** Los problemas más comunes, a un toque de su solución. Sin preguntas ni desplegables. */
export function HelpTools({ locale }: { locale: Locale }) {
  const c = copy[locale], to = [routes.connection[locale], "/help#cortafuegos", routes.delay[locale], "/help#tirones", "/help#mando", routes.monitor[locale]];
  return (
    <div className="mb-10">
      <h2 className="text-[1.75rem]">{c.title}</h2>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{c.problems.map((problem, i) => { const Icon = icons[i]; return (
        <li key={problem}><Link data-cuenta="ayuda-solucion" href={href(locale, to[i])} className="press flex h-full min-h-16 items-center gap-4 rounded-2xl bg-white/8 px-5 py-3 text-lg leading-snug font-semibold hover:bg-white/14"><Icon aria-hidden="true" className="size-6 shrink-0 text-neon" />{problem}</Link></li>
      ); })}</ul>
      <p className="mt-5 text-lg text-suave"><strong className="font-semibold text-white">{c.test}</strong> {c.how} <a data-cuenta="probar-pantalla" className="enlace font-semibold whitespace-nowrap text-neon" href={href(locale, `/help/test`)}>browscreen.app{href(locale, "/help/test").slice(3)}</a></p>
    </div>
  );
}

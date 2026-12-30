import { HelpNav } from "@/components/HelpNav";

type Section = { title: string; text: readonly string[] };
const slug = (title: string) => title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Texto largo con índice, como en la ayuda. Lo usan Privacidad y Condiciones. */
export function Sections({ label, sections }: { label: string; sections: Section[] }) {
  return (
    <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[minmax(16.25rem,1fr)_minmax(0,2fr)]">
      <HelpNav label={label} items={sections.map(({ title }) => ({ id: slug(title), q: title }))} />
      <div>{sections.map(({ title, text }) => <section key={title} id={slug(title)} className="border-t border-white/12 py-8 first:border-0 first:pt-0 lg:last:min-h-[45svh]"><h2 className="apartado text-[1.75rem]">{title}</h2>{text.map((line) => <p key={line} className="mt-3 max-w-[65ch] text-lg text-suave">{line}</p>)}</section>)}</div>
    </div>
  );
}

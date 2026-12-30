import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LuCircleCheck, LuMonitor } from "react-icons/lu";
import { features } from "@/config/features";
import { activateDevice } from "@/features/account/actions";
import { control, field } from "@/features/account/controls";
import { Devices } from "@/features/account/Devices";
import { Frame, Notice, Panel } from "@/features/account/Frame";
import { getText } from "@/i18n";
import { requireViewer } from "@/server/auth/viewer";
import { cleanCode, findRequest, getDevices } from "@/server/licenses";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: (await getText(params)).t.license.title }; }

/** La abre la aplicación con el código. Aquí se confirma con la cuenta. */
export default async function ActivatePage({ params, searchParams }: Props) {
  if (!features.licenses) notFound();
  const { t, locale } = await getText(params), l = t.license, query = await searchParams, code = cleanCode(query.codigo);
  const viewer = await requireViewer(locale, code ? `activar?codigo=${code}` : "activar");
  if (query.aviso === "done") return <Frame title={l.doneTitle} intro={l.done} guest={{ kind: "pc", line: t.toys.guests.connected }}><LuCircleCheck aria-hidden="true" className="mx-auto size-12 text-neon" /></Frame>;
  const [request, devices] = await Promise.all([code ? findRequest(code) : null, getDevices(viewer.id)]);
  const language = <input type="hidden" name="locale" value={locale} />;
  return (
    <Frame title={l.title} intro={request ? l.intro : undefined}>
      {(query.aviso === "expired" || (code && !request)) && <Notice bad>{l.expired}</Notice>}
      {query.aviso === "full" && <Notice bad>{l.full}</Notice>}
      <Panel className="text-center">{request ? (
        <form action={activateDevice}>
          {language}<input type="hidden" name="code" value={request.code} />
          <p className="font-mono text-[clamp(2rem,9vw,3.25rem)] leading-none font-bold tracking-tight text-neon">{request.code}</p>
          <p className="mt-5 flex items-center justify-center gap-3 text-lg font-semibold break-all"><LuMonitor aria-hidden="true" className="shrink-0" />{request.name}</p>
          <p className="mt-2 mb-6 text-gris">{l.warning}</p>
          <button className={control("main", "w-full")}>{l.approve}</button>
        </form>
      ) : (
        <form className="grid gap-4 text-left"><div><label htmlFor="codigo" className="mb-2 block font-semibold">{l.code}</label><input id="codigo" name="codigo" required maxLength={9} autoComplete="off" autoCapitalize="characters" placeholder="ABCD-2345" className={`${field} text-center uppercase`} /></div><button className={control("main")}>{l.next}</button></form>
      )}</Panel>
      {(query.aviso === "full" || (!request && devices.length > 0)) && <Panel title={l.devices}><Devices t={l} locale={locale} devices={devices} code={code ?? undefined} /></Panel>}
    </Frame>
  );
}

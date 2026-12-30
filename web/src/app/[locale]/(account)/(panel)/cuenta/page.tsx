import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { LuDownload, LuMonitorSmartphone } from "react-icons/lu";
import { features } from "@/config/features";
import { closeOthers, removeAccount, saveName } from "@/features/account/actions";
import { control, field } from "@/features/account/controls";
import { Devices } from "@/features/account/Devices";
import { EmailChange } from "@/features/account/EmailChange";
import { Frame, Notice, Panel, Row, Tag } from "@/features/account/Frame";
import { deviceName, showDate } from "@/features/account/format";
import { TwoStep } from "@/features/account/TwoStep";
import { getText } from "@/i18n";
import { requireViewer } from "@/server/auth/viewer";
import { getDevices, MAX_DEVICES } from "@/server/licenses";
import { getDb } from "@/server/db";
import { session } from "@/server/db/schema";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: (await getText(params)).t.account.title }; }

export default async function AccountPage({ params, searchParams }: Props) {
  const { t, locale } = await getText(params), a = t.account, s = t.twoStep, viewer = await requireViewer(locale), { aviso } = await searchParams;
  const now = new Date(), role = viewer.admin ? "admin" : "user", wrong = aviso === "distinto", devices = features.licenses ? await getDevices(viewer.id) : [];
  const sessions = (await (await getDb()).select().from(session).where(eq(session.userId, viewer.id)).orderBy(asc(session.createdAt))).filter((item) => item.expiresAt > now);
  const language = <input type="hidden" name="locale" value={locale} />;
  return (
    <Frame wide title={viewer.name ? `${a.hello}, ${viewer.name}` : a.title} intro={`${a.member} ${showDate(viewer.createdAt, locale)}`}>
      <Panel title={a.profile} tag={<Tag look={role === "user" ? "off" : "admin"}>{a.roles[role]}</Tag>}>
        <form action={saveName} className="mb-5 flex flex-wrap items-end gap-3">
          {language}
          <div className="min-w-0 flex-1 basis-52"><label htmlFor="name" className="mb-2 block font-semibold">{a.name}</label><input id="name" name="name" defaultValue={viewer.name} maxLength={80} autoComplete="name" className={field} /></div>
          <button className={control("main")}>{a.save}</button>
        </form>
        {aviso === "guardado" && <Notice>{a.saved}</Notice>}
        <EmailChange key={viewer.email} t={t.email} locale={locale} email={viewer.email} admin={viewer.admin} cancel={s.cancel} openLink={t.login.openLink} />
      </Panel>
      {features.licenses && <Panel id="equipos" title={t.license.devices} text={t.license.devicesText} tag={<Tag on={devices.length > 0}>{devices.length} / {MAX_DEVICES}</Tag>}><Devices t={t.license} locale={locale} devices={devices} /></Panel>}
      <Panel id="seguridad" title={s.title} text={viewer.twoFactor ? s.textOn : s.text} tag={<Tag on={viewer.twoFactor}>{viewer.twoFactor ? s.on : s.off}</Tag>}>{aviso === "protege" && !viewer.twoFactor && <Notice>{s.adminNeeds}</Notice>}<TwoStep t={s} on={viewer.twoFactor} /></Panel>
      <Panel id="sesiones" title={a.sessions} text={a.sessionsText}>
        <ul>{sessions.map((item) => <li key={item.id} className="group border-t border-white/8 py-3.5 first:border-0 first:pt-0 last:pb-0"><Row icon={<LuMonitorSmartphone />} title={deviceName(item.userAgent) ?? a.unknownDevice} text={`${a.since} ${showDate(item.createdAt, locale)}`}>{item.id === viewer.sessionId && <Tag>{a.thisDevice}</Tag>}</Row></li>)}</ul>
        {sessions.length > 1 && <form action={closeOthers} className="mt-5">{language}<button className={control()}>{a.closeOthers}</button></form>}
        {aviso === "cerradas" && <Notice>{a.closed}</Notice>}
      </Panel>
      <Panel title={a.data}>
        <div className="mb-4"><Row title={a.copy} text={a.copyText}><a href="/api/cuenta/datos" download className={control()}><LuDownload aria-hidden="true" />{a.download}</a></Row></div>
        <details id="borrar" open={wrong} className="scroll-mt-24 border-t border-white/8 pt-4">
          <summary className="press -mx-4 flex min-h-11 items-center rounded-xl px-4 font-semibold text-[#ffcec8] hover:bg-[#61201a]">{a.remove}</summary>
          <form action={removeAccount} className="mt-2">
            {language}<label htmlFor="confirm" className="mb-3 block text-gris">{a.dataText} {a.removeText}</label>
            <div className="flex flex-wrap gap-3"><input id="confirm" name="confirm" type="email" required autoComplete="off" className={`${field} min-w-0 flex-1 basis-52`} /><button className={control("danger")}>{a.removeButton}</button></div>
            {wrong && <p role="alert" className="mt-3 text-[#ffcec8]">{a.removeWrong}</p>}
          </form>
        </details>
      </Panel>
    </Frame>
  );
}

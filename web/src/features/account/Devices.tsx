import { LuMonitor } from "react-icons/lu";
import { site } from "@/config/site";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/es";
import { dropDevice } from "./actions";
import { control } from "./controls";
import { showDate } from "./format";
import { Row } from "./Frame";

type Device = { id: string; name: string; seenAt: Date; link: string | null };
export function Devices({ t, locale, devices, code }: { t: Dictionary["license"]; locale: Locale; devices: Device[]; code?: string }) {
  if (!devices.length) return <Row icon={<LuMonitor />} title={t.none} text={t.noneText} />;
  return (
    <>
      <ul>{devices.map((item) => (
        <li key={item.id} className="border-t border-white/8 py-3.5 text-left first:border-0 first:pt-0"><Row icon={<LuMonitor />} title={item.name} text={`${t.seen} ${showDate(item.seenAt, locale)}${item.link ? ` · ${new URL(site.url).host}/${item.link}` : ""}`}>
          <form action={dropDevice}><input type="hidden" name="locale" value={locale} /><input type="hidden" name="id" value={item.id} />{code && <input type="hidden" name="code" value={code} />}<button aria-label={`${t.remove}: ${item.name}`} className={control()}>{t.remove}</button></form>
        </Row></li>
      ))}</ul>
      <p className="mt-3 text-[0.9375rem] text-gris">{t.removeNote}</p>
    </>
  );
}

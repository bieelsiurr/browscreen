import type { Locale } from "@/i18n/config";

const tag = { es: "es-ES", en: "en-GB" };
export const showDate = (date: Date, locale: Locale) => new Intl.DateTimeFormat(tag[locale], { dateStyle: "long", timeZone: "Europe/Madrid" }).format(date);

/** «Chrome · Windows» a partir de lo que declara el navegador. */
export function deviceName(agent: string | null) {
  const find = (list: [RegExp, string][]) => list.find(([test]) => test.test(agent ?? ""))?.[1];
  const browser = find([[/Edg\//, "Edge"], [/OPR\//, "Opera"], [/Firefox\//, "Firefox"], [/Chrome\//, "Chrome"], [/Safari\//, "Safari"]]);
  const system = find([[/Windows/, "Windows"], [/Android/, "Android"], [/iPhone|iPad/, "iOS"], [/Mac OS/, "macOS"], [/Linux/, "Linux"]]);
  return [browser, system].filter(Boolean).join(" · ") || null;
}

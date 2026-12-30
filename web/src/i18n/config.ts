export const locales = ["es", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "es";
export const isLocale = (value: string): value is Locale => (locales as readonly string[]).includes(value);

/** Quien habla catalán, gallego o euskera suele entender mejor el español que el inglés. */
const near: Record<string, Locale> = { ca: "es", gl: "es", eu: "es" };

/** Primer idioma admitido de Accept-Language, respetando su prioridad. Si no pide ninguno, español; si pide otros, inglés. */
export function preferredLocale(header: string | null): Locale {
  const wanted = (header ?? "").split(",").map((part) => {
    const [tag, q] = part.trim().split(";q=");
    return { tag: tag.slice(0, 2).toLowerCase(), q: q ? Number(q) : 1 };
  }).filter((item) => /^[a-z]{2}$/.test(item.tag) && item.q > 0).sort((a, b) => b.q - a.q);
  if (!wanted.length) return defaultLocale;
  return wanted.map((item) => (isLocale(item.tag) ? item.tag : near[item.tag])).find(Boolean) ?? "en";
}

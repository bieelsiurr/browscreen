import { isLocale, type Locale } from "@/i18n/config";
import { href, inner } from "@/i18n/languagePath";

/** Destino tras entrar. Solo páginas propias, con su dirección en el idioma que traen. Acepta también las direcciones viejas. */
export function safeBack(value: unknown, locale: string) {
  const fallback = href(isLocale(locale) ? locale : "es", "/cuenta");
  const found = typeof value === "string" ? value.match(/^\/(es|en)(\/[^?#]*)(\?codigo=[A-Z0-9]{4}-[A-Z0-9]{4})?$/) : null;
  if (!found) return fallback;
  const page = inner(found[2]), query = found[3] ?? "";
  if (!/^\/(cuenta|admin|activar)$/.test(page) || (query && page !== "/activar")) return fallback;
  return href(found[1] as Locale, page + query);
}

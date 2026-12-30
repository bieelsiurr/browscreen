import { defaultLocale, locales, type Locale } from "./config";
import { translate } from "./languagePath";

/** Dirección canónica y versiones en otros idiomas de una página. */
export const alternates = (locale: Locale, path = "") => ({
  canonical: `/${locale}${translate(path, locale)}`,
  languages: { ...Object.fromEntries(locales.map((item) => [item, `/${item}${translate(path, item)}`])), "x-default": translate(path, defaultLocale) || "/" },
});

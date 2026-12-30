import "server-only";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";
import en from "./en";
import es, { type Dictionary } from "./es";

const dictionaries: Record<Locale, Dictionary> = { es, en };

/** Textos fuera de una página, por ejemplo en un correo. */
export const texts = (locale: Locale) => dictionaries[locale];

/** Valida el idioma de la ruta y devuelve sus textos. */
export async function getText(params: Promise<{ locale: string }>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { locale, t: dictionaries[locale] };
}

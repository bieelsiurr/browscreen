import "server-only";
import { publicPages } from "@/config/pages";
import { site } from "@/config/site";
import { locales, type Locale } from "@/i18n/config";
import { describe } from "@/i18n/describe";
import { translate } from "@/i18n/languagePath";

export type Checked = { locale: Locale; path: string; page: string; title: string; description: string; problems: string[] };
/** Lo que Google suele mostrar entero. Son orientativos: corta por ancho, no por letras. */
const TITLE = 60, SHORT = 70, LONG = 160;

/** Revisa título y descripción de cada página pública, en los dos idiomas. */
export function checkPages(): Checked[] {
  const all = locales.flatMap((locale) => publicPages.map((page) => {
    const path = translate(page, locale), { title, description } = describe(locale, path);
    return { locale, path, page: page || "/", title: path ? `${title} · ${site.name}` : title, description, problems: [] as string[] };
  }));
  for (const page of all) {
    const twin = (key: "title" | "description") => all.some((other) => other !== page && other[key] === page[key]);
    if (page.title.length > TITLE) page.problems.push(`Título de ${page.title.length} letras: puede salir cortado`);
    if (page.description.length > LONG) page.problems.push(`Descripción de ${page.description.length} letras: puede salir cortada`);
    if (page.description.length < SHORT) page.problems.push(`Descripción de ${page.description.length} letras: demasiado corta`);
    if (twin("title")) page.problems.push("Otra página tiene el mismo título");
    if (twin("description")) page.problems.push("Otra página tiene la misma descripción");
  }
  return all;
}
/** Buscadores y asistentes que pueden traer visitas, por su dominio. */
export const engines = /^((.+\.)?google\.[a-z.]+|bing\.com|duckduckgo\.com|(.+\.)?yahoo\.com|ecosia\.org|search\.brave\.com|qwant\.com|startpage\.com|yandex\.[a-z.]+|(.+\.)?baidu\.com)$/;
export const assistants = /^(chatgpt\.com|(.+\.)?openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com)$/;

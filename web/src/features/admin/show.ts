/** Formatos del panel, que solo está en español. */
const number = new Intl.NumberFormat("es-ES"), short = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
const moment = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" }), date = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: "Europe/Madrid" });
export const showNumber = (value: number) => number.format(value);
export const showShare = (part: number, all: number) => (all ? `${short.format((part / all) * 100)} %` : "—");
export const showMoment = (value: Date) => moment.format(value);
export const showDay = (value: Date) => date.format(value);
export const showTime = (seconds: number) => (seconds < 60 ? `${Math.round(seconds)} s` : `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`);
const countries = new Intl.DisplayNames(["es"], { type: "region" });
export const showCountry = (code: string) => { if (!/^[A-Z]{2}$/.test(code)) return "Sin dato"; try { return countries.of(code) ?? code; } catch { return code; } };
export const showPage = (page: string) => (page === "/" ? "Portada" : page);
export const deviceNames: Record<string, string> = { movil: "Móvil", tablet: "Tablet", pc: "PC", tele: "Tele" };
export const languageNames: Record<string, string> = { es: "Español", en: "Inglés" };

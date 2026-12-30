/** Los días se cuentan en hora de Madrid, también para altas e ingresos. */
export const ZONE = "Europe/Madrid";
const format = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
export const today = () => format.format(new Date());
export const shift = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

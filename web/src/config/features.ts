import "server-only";

const set = (...keys: string[]) => keys.every((key) => process.env[key]?.trim());

/**
 * Qué partes están activas. El modo local solo existe con npm run dev, que escucha en este equipo:
 * usa una base de datos en .data y enseña el enlace de acceso en pantalla.
 * Fuera de él, cada parte aparece cuando tiene toda su configuración.
 */
const local = process.env.NODE_ENV === "development";
const data = local || set("DATABASE_URL");
const accounts = local || (data && set("AUTH_SECRET", "SMTP_URL", "MAIL_FROM"));
export const features = {
  local, data, accounts,
  /** Crear cuentas nuevas. Sin SIGNUP_OPEN solo entran el Admin y quien ya tenía una. */
  signup: accounts && (local || process.env.SIGNUP_OPEN === "true"),
  licenses: accounts && (local || set("LICENSE_PRIVATE_KEY")),
};

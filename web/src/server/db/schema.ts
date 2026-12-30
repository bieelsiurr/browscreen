import { bigint, boolean, date, index, integer, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

const time = (name: string) => timestamp(name, { withTimezone: true });
const created = () => time("created_at").notNull().defaultNow();
const updated = () => time("updated_at").notNull().defaultNow();

/* Cuentas. Los nombres de las propiedades son los que espera Better Auth. */
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  /** El rol no se guarda aquí. Ver auth/roles.ts. */
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("user_created_idx").on(t.createdAt)]);

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  expiresAt: time("expires_at").notNull(),
  /** Siempre vacío: la dirección IP no se guarda. */
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("session_user_idx").on(t.userId)]);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: time("access_token_expires_at"),
  refreshTokenExpiresAt: time("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("account_user_idx").on(t.userId)]);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: time("expires_at").notNull(),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("verification_identifier_idx").on(t.identifier)]);

/** Verificación en dos pasos. La clave y los códigos de respaldo se guardan cifrados con AUTH_SECRET. */
export const twoFactor = pgTable("two_factor", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().unique().references(() => user.id, { onDelete: "cascade" }),
  secret: text("secret").notNull(),
  backupCodes: text("backup_codes").notNull(),
  verified: boolean("verified").notNull().default(true),
  failedVerificationCount: integer("failed_verification_count").notNull().default(0),
  lockedUntil: time("locked_until"),
});

/** Qué se suma. entry: llegadas desde fuera, que hacen de visitas. visit: páginas vistas. stay y left: segundos y salidas, para la media. end: bajan hasta el final. */
export type Kind = "visit" | "entry" | "source" | "campaign" | "country" | "device" | "browser" | "system" | "language" | "hour" | "stay" | "left" | "end" | "action" | "vital" | "error" | "missing" | "download";
/** Totales por día. No hay filas por visita ni nada que identifique a nadie. */
export const metric = pgTable("metric", {
  day: date("day").notNull(),
  kind: text("kind").$type<Kind>().notNull(),
  label: text("label").notNull(),
  count: integer("count").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.day, t.kind, t.label] })]);

/* Cobros de PRO, retirados el 30 de diciembre de 2026 sin haber vendido nada. La web ya no usa estas cuatro tablas. Siguen para no borrar datos en una actualización. */
export const customer = pgTable("customer", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  externalId: text("external_id").notNull().unique(),
});

export const purchase = pgTable("purchase", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["subscription", "lifetime"] }).notNull(),
  interval: text("interval", { enum: ["month", "year", "once"] }).notNull(),
  status: text("status").notNull(),
  renewsAt: time("renews_at"),
  cancelling: boolean("cancelling").notNull().default(false),
  /** Momento del último aviso aplicado, en segundos. Evita que uno atrasado pise a otro más nuevo. */
  eventAt: bigint("event_at", { mode: "number" }).notNull(),
  createdAt: created(),
}, (t) => [index("purchase_user_idx").on(t.userId)]);

/** Al borrar la cuenta el pago se conserva, sin vínculo con la persona. */
export const payment = pgTable("payment", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  amount: integer("amount").notNull(),
  refunded: integer("refunded").notNull().default(0),
  currency: text("currency").notNull(),
  paidAt: time("paid_at").notNull(),
}, (t) => [index("payment_paid_idx").on(t.paidAt), index("payment_user_idx").on(t.userId)]);

/** Avisos ya procesados, para no aplicar dos veces el mismo. */
export const billingEvent = pgTable("billing_event", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  createdAt: created(),
});

/* Lista de espera de la beta, retirada el 28 de diciembre de 2026. La web ya no la usa. La tabla sigue para no borrar datos en una actualización. */
export const receivers = ["tv", "tablet", "phone", "pc"] as const;
export const waitlist = pgTable("waitlist", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  receiver: text("receiver", { enum: receivers }).notNull(),
  locale: text("locale", { enum: ["es", "en"] }).notNull(),
  mailedAt: time("mailed_at"),
  confirmedAt: time("confirmed_at"),
  invitedAt: time("invited_at"),
  downloadedAt: time("downloaded_at"),
  createdAt: created(),
}, (t) => [index("waitlist_confirmed_idx").on(t.confirmedAt)]);

/** Problemas enviados desde la aplicación. Sin IP ni vínculo con la cuenta. El correo solo está si la persona lo escribe. */
export const report = pgTable("report", {
  /** Lo crea la aplicación, para que un reintento no se guarde dos veces. */
  id: text("id").primaryKey(),
  message: text("message").notNull(),
  email: text("email"),
  details: text("details").notNull(),
  version: text("version").notNull(),
  locale: text("locale", { enum: ["es", "en"] }).notNull(),
  closedAt: time("closed_at"),
  createdAt: created(),
}, (t) => [index("report_created_idx").on(t.createdAt)]);

/** Lo que se hace desde el panel. La persona afectada se guarda por su cuenta, no por su correo: si la borra, deja de saberse quién era. */
export const audit = pgTable("audit", {
  id: text("id").primaryKey(),
  action: text("action").notNull(),
  detail: text("detail").notNull().default(""),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: created(),
}, (t) => [index("audit_created_idx").on(t.createdAt)]);

/* Equipos conectados. El secreto lo crea la aplicación y aquí solo queda su huella. */
export const licenseRequest = pgTable("license_request", {
  secretHash: text("secret_hash").primaryKey(),
  code: text("code").notNull().unique(),
  device: text("device").notNull(),
  name: text("name").notNull(),
  expiresAt: time("expires_at").notNull(),
});

export const activation = pgTable("activation", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  device: text("device").notNull(),
  name: text("name").notNull(),
  secretHash: text("secret_hash").notNull().unique(),
  seenAt: time("seen_at").notNull().defaultNow(),
  createdAt: created(),
}, (t) => [uniqueIndex("activation_device_idx").on(t.userId, t.device)]);

/** Enlace personalizado, uno por equipo. La dirección es la del PC en su red local. Se borra al quitar el equipo. */
export const link = pgTable("link", {
  activationId: text("activation_id").primaryKey().references(() => activation.id, { onDelete: "cascade" }),
  name: text("name").notNull().unique(),
  address: text("address"),
  updatedAt: updated(),
});

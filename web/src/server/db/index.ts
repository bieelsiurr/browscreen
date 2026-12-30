import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { features } from "@/config/features";
import { dataDir } from "@/server/env";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;
let current: Promise<Db> | undefined;
const cache = globalThis as unknown as { browscreenDb?: Promise<Db> };

const folder = () => path.resolve(/* turbopackIgnore: true */ process.cwd(), "drizzle");

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL?.trim();
  if (url) {
    const [{ drizzle }, { Pool }] = await Promise.all([import("drizzle-orm/node-postgres"), import("pg")]);
    const pool = new Pool({ connectionString: url, max: Number(process.env.DATABASE_POOL) || 5, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 10_000 });
    // Una conexión en reposo puede cortarse. Sin esto, el aviso cerraría el proceso; el grupo abre otra.
    pool.on("error", (error) => console.error("Conexión de base de datos cerrada:", error.message));
    // Vercel suspende los procesos. Antes de hacerlo, espera a que se cierren las conexiones en reposo.
    if (process.env.VERCEL) (await import("@vercel/functions")).attachDatabasePool(pool);
    return drizzle(pool, { schema });
  }
  if (!features.local) throw new Error("Falta DATABASE_URL");
  // En local, PostgreSQL embebido con las mismas tablas y migraciones que en producción.
  const [{ drizzle }, { migrate }, { PGlite }] = await Promise.all([import("drizzle-orm/pglite"), import("drizzle-orm/pglite/migrator"), import("@electric-sql/pglite")]);
  mkdirSync(dataDir(), { recursive: true });
  const db = drizzle(new PGlite(path.join(dataDir(), "db")), { schema });
  await migrate(db, { migrationsFolder: folder() });
  return db as unknown as Db;
}
/** Con npm run dev la conexión sobrevive a los cambios de código. Al recargar, aplica las migraciones nuevas sin reiniciar. */
async function update(db: Db) {
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  await migrate(db as unknown as Parameters<typeof migrate>[0], { migrationsFolder: folder() });
  return db;
}

/** Conexión única. Se abre la primera vez que se usa, nunca al compilar. */
export function getDb() {
  if (current) return current;
  const before = cache.browscreenDb, reuse = before && (features.local && !process.env.DATABASE_URL?.trim() ? before.then(update) : before);
  // En cadena: dos partes de la web que se cargan a la vez no migran a la vez.
  return (current = cache.browscreenDb = (reuse ?? connect()).catch((error) => { current = undefined; cache.browscreenDb = before; throw error; }));
}

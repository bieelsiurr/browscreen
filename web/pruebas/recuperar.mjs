import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { fileURLToPath } from "node:url";

// Solo datos sintéticos en memoria. No lee .env, la base de desarrollo ni la de producción.
const source = new PGlite();
const migrationsFolder = fileURLToPath(new URL("../drizzle/", import.meta.url));
const sample = "select day::text, kind, label, count from metric order by day";
const beta = "select id, email, receiver, locale, confirmed_at is not null as confirmed, invited_at is not null as invited, downloaded_at is not null as downloaded from waitlist order by id";
const start = performance.now();
let archive, expected, guests;
try {
  await migrate(drizzle(source), { migrationsFolder });
  await source.exec("insert into metric values ('2026-12-25','visit','/help',7),('2026-12-26','download','windows',2)");
  await source.exec(`insert into waitlist (id,email,receiver,locale,confirmed_at,invited_at,downloaded_at) values
    ('uno','uno@example.test','tv','es',now(),now(),now()),
    ('dos','dos@example.test','tablet','en',now(),null,null)`);
  guests = (await source.query(beta)).rows;
  expected = (await source.query(sample)).rows;
  archive = await source.dumpDataDir("gzip");
} finally { await source.close(); }

const target = new PGlite({ loadDataDir: archive });
try {
  await migrate(drizzle(target), { migrationsFolder });
  assert.deepEqual((await target.query(sample)).rows, expected);
  assert.deepEqual((await target.query(beta)).rows, guests);
  await target.exec("update waitlist set invited_at=now() where id='dos'");
  assert.equal((await target.query(beta)).rows.find(row => row.id === "dos").invited, true);
  await target.exec("update metric set count=count+1 where kind='visit'");
  assert.equal((await target.query(sample)).rows[0].count, 8);
  console.log("PASS dos invitaciones y dos metricas recuperadas en", Math.round(performance.now() - start), "ms");
  console.log("PASS copia restaurada, migraciones, lectura y escritura en PGlite");
} finally { await target.close(); }

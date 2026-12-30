// Writes release-notes.md from the list of changes of the website. node .github/release-notes.mjs VERSION INSTALLER
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import en from "../web/src/i18n/en.ts";
import es from "../web/src/i18n/es.ts";

const [version, installer] = process.argv.slice(2);
const list = (texts, name) => {
  const found = texts.changesPage.items.find((item) => item.version === version);
  if (!found) throw new Error(`${name}: no changes for ${version} in web/src/i18n`);
  return found.changes.map((line) => `- ${line}`).join("\n");
};
const hash = createHash("sha256").update(readFileSync(installer)).digest("hex").toUpperCase();

writeFileSync("release-notes.md", `${list(en, "en.ts")}

**Windows 10 and 11.** Download \`${installer}\` and open it. It is not signed: on the blue Windows warning, choose **More info** and **Run anyway**.

---

${list(es, "es.ts")}

**Windows 10 y 11.** Descarga \`${installer}\` y ábrelo. No va firmado: en el aviso azul de Windows, pulsa **Más información** y **Ejecutar de todas formas**.

SHA-256: \`${hash}\`
`);

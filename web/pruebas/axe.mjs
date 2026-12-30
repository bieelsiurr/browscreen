import { createRequire } from "node:module";
const file = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

/** Revisión automática WCAG AA. Devuelve los fallos en una línea cada uno. */
export async function accessibility(page) {
  await page.addScriptTag({ path: file });
  return page.evaluate(async () => {
    const { violations } = await window.axe.run({ exclude: [["nextjs-portal"]] }, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] });
    return violations.map((item) => `${item.id}: ${item.nodes.slice(0, 4).map((node) => `${node.target.join(" ")} ${node.any[0]?.message ?? ""}`).join(" | ")}`);
  });
}

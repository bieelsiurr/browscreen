/** Una celda que empieza por estos signos se ejecutaría como fórmula al abrirla en Excel. */
const cell = (value: unknown) => { const text = String(value ?? ""), safe = typeof value === "string" && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text; return /[";\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe; };
/** Con punto y coma y marca UTF-8, que es como Excel en español lo abre bien. */
export const toCsv = (heads: string[], rows: unknown[][]) => "\uFEFF" + [heads, ...rows].map((row) => row.map(cell).join(";")).join("\r\n");

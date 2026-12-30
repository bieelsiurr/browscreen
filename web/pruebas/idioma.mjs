import assert from "node:assert/strict";
import { languagePath } from "../src/i18n/languagePath.ts";

const cases = [
  ["/es", "en", "", "", "/en"],
  ["/en/help", "es", "", "#sonido", "/es/ayuda#sonido"],
  ["/es/help", "es", "", "#sonido", "/es/ayuda#sonido"],
  ["/es/ayuda", "en", "", "#sonido", "/en/help#sonido"],
  ["/en/descargar", "en", "", "", "/en/download"],
  ["/es/download", "es", "", "", "/es/descargar"],
  ["/es/legal", "es", "", "", "/es/aviso-legal"],
  ["/en/aviso-legal", "en", "", "", "/en/legal"],
  ["/es/admin/cuentas", "en", "", "", "/en/admin/cuentas"],
  ["/es", "en", "", "#como", "/en#como"],
  ["/en/cuenta/facturacion", "es", "", "", "/es/cuenta"],
  ["/es/cuenta/facturacion", "en", "", "", "/en/account"],
  ["/es/activar", "en", "?codigo=DEMO-0000", "", "/en/activate?codigo=DEMO-0000"],
  ["/es/entrar", "en", "?volver=%2Fes%2Fcuenta", "", "/en/sign-in?volver=%2Fen%2Faccount"],
  ["/en/sign-in/confirm", "es", "?token=demo&volver=%2Fen%2Factivar%3Fcodigo%3DDEMO-0000", "", "/es/entrar/confirmar?token=demo&volver=%2Fes%2Factivar%3Fcodigo%3DDEMO-0000"],
  ["/es/entrar", "en", "?volver=%2F%2Fexample.invalid", "", "/en/sign-in?volver=%2F%2Fexample.invalid"],
];
for (const [path, locale, search, hash, expected] of cases) {
  assert.equal(languagePath(path, locale, search, hash), expected);
}
console.log("PASS", cases.length, "cambios de idioma");

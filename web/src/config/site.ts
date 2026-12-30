/** Datos de la web y de la versión. Lo que falta por decidir es null y no se inventa. */
const env = (key: string) => process.env[key]?.trim() || null;

export const site = {
  name: "Browscreen",
  url: process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://browscreen.app",
  published: process.env.SITE_PUBLISHED === "true",
  /** Las condiciones de uso son un borrador hasta que el titular las revise y ponga TERMS_APPROVED=true. */
  termsApproved: process.env.TERMS_APPROVED === "true",
  release: { version: "0.4.37", url: env("RELEASE_URL"), sizeMb: env("RELEASE_SIZE_MB"), sha256: env("RELEASE_SHA256") },
  /** Dirección del código, cuando sea público. Pone el enlace en el pie y la licencia en las condiciones. */
  source: env("SOURCE_URL"),
  /** Códigos para demostrar a Google y a Bing que la web es del titular. Bing se importó de Search Console y no necesita código. */
  verify: { google: env("GOOGLE_SITE_VERIFICATION"), bing: env("BING_SITE_VERIFICATION") },
  /** Opcionales. Sin ellos, el aviso legal dice que faltan. */
  owner: { name: env("OWNER_NAME"), address: env("OWNER_ADDRESS"), email: env("OWNER_EMAIL") },
  /** Correos públicos de contacto. */
  contact: { es: "hola@browscreen.app", en: "hey@browscreen.app" },
} as const;

if (site.published) {
  const missing = Object.entries({
    ...(site.release.url && { RELEASE_SHA256: site.release.sha256 }),
    TERMS_APPROVED: site.termsApproved,
  }).filter(([, value]) => !value).map(([key]) => key);
  if (missing.length) throw new Error(`No se puede publicar. Faltan: ${missing.join(", ")}`);
}

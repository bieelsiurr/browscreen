import { site } from "@/config/site";

/** Última versión de Windows, para el aviso de la aplicación. Vacía mientras la descarga esté cerrada: así nadie recibe un aviso que no puede seguir. */
export const dynamic = "force-dynamic";
export const GET = () => Response.json({ version: site.release.url ? site.release.version : "" }, { headers: { "Cache-Control": "public, max-age=300" } });

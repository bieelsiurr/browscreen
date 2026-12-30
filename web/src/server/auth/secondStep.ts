import "server-only";
import { APIError, createAuthMiddleware } from "better-auth/api";
import type { BetterAuthPlugin } from "better-auth";
import { twoFactor } from "better-auth/plugins/two-factor";
import { defaultLocale, isLocale } from "@/i18n/config";
import { baseUrl } from "@/server/env";
import { safeBack } from "./back";
import { href } from "@/i18n/languagePath";

const VERIFY = "/magic-link/verify", CODES = ["/two-factor/verify-totp", "/two-factor/verify-backup-code"];

/** Lo que solo se hace desde la cuenta, con el código delante. Ver twoFactor.ts. */
export const closedPaths = ["/two-factor/enable", "/two-factor/disable", "/two-factor/get-totp-uri", "/two-factor/generate-backup-codes", "/two-factor/send-otp", "/two-factor/verify-otp"];

/**
 * Verificación en dos pasos. El plugin solo vigila las entradas con contraseña y aquí se entra con un enlace,
 * así que su comprobación se lleva al enlace: borra la sesión recién creada y deja pendiente el código.
 * Si una versión nueva cambia esa pieza, la web no arranca en vez de dejar entrar sin código.
 */
export function secondStep() {
  const plugin = twoFactor({ issuer: "Browscreen", allowPasswordless: true });
  if (plugin.hooks.after.length !== 1) throw new Error("Revisa la verificación en dos pasos: ha cambiado el plugin");
  plugin.hooks.after[0].matcher = (context) => context.path === VERIFY;

  const askCode = {
    id: "browscreen-second-step",
    hooks: {
      // Con la sesión ya abierta, estas direcciones servirían para probar códigos sin límite.
      before: [{
        matcher: (context) => CODES.includes(context.path ?? ""),
        handler: createAuthMiddleware(async (ctx) => {
          if (!ctx.request) return;
          const cookie = await ctx.getSignedCookie(ctx.context.authCookies.sessionToken.name, ctx.context.secret);
          if (cookie && (await ctx.context.internalAdapter.findSession(cookie))) throw new APIError("FORBIDDEN", { message: "Session already open" });
        }),
      }],
      after: [{
        matcher: (context) => context.path === VERIFY,
        handler: createAuthMiddleware(async (ctx) => {
          const pending = (ctx.context.returned as { twoFactorRedirect?: boolean } | undefined)?.twoFactorRedirect;
          if (!pending) return;
          const wanted = String(ctx.query?.callbackURL ?? ""), first = wanted.split("/")[1], locale = isLocale(first) ? first : defaultLocale;
          throw ctx.redirect(`${baseUrl()}${href(locale, "/entrar/codigo")}?${new URLSearchParams({ volver: safeBack(wanted, locale) })}`);
        }),
      }],
    },
  } satisfies BetterAuthPlugin;
  return [plugin, askCode] as const;
}

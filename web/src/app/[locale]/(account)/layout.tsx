import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Turn } from "@/components/ui/Turn";
import { features } from "@/config/features";
import { Faces } from "@/features/account/Faces";
import { getText } from "@/i18n";

// Se decide en cada petición, nunca al compilar.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Marco de la cuenta, con el aspecto de la aplicación y el mismo pie que el resto de la web. No cuenta visitas. */
export default async function AccountLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  if (!features.accounts) notFound();
  const { t, locale } = await getText(params);
  return (
    <Turn><div id="top" data-carbon className="relative">
      <div className="relative isolate flex min-h-svh flex-col">
        <Faces />
        <a href="#contenido" className="sr-only z-40 rounded-xl bg-neon px-4 py-3 font-bold text-tinta focus:not-sr-only focus:absolute focus:top-3 focus:left-3">{t.nav.skip}</a>
        <Header t={t.nav} locale={locale} account={t.account.nav} />
        <main id="contenido" className="flex flex-1 flex-col">{children}</main>
      </div>
      <Footer t={t.footer} nav={t.nav} locale={locale} account={t.account.nav} />
    </div></Turn>
  );
}

import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { PageView } from "@/components/PageView";
import { Turn } from "@/components/ui/Turn";
import { features } from "@/config/features";
import { getText } from "@/i18n";

/** Marco de la web pública. Es la única parte que cuenta visitas. */
export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { t, locale } = await getText(params);
  return (
    <Turn><div id="top" className="relative">
      <a href="#contenido" className="sr-only z-40 rounded-xl bg-neon px-4 py-3 font-bold text-tinta focus:not-sr-only focus:absolute focus:top-3 focus:left-3">{t.nav.skip}</a>
      <Header t={t.nav} locale={locale} account={features.signup ? t.account.nav : undefined} />
      <main id="contenido">{children}</main>
      <Footer t={t.footer} nav={t.nav} locale={locale} account={features.signup ? t.account.nav : undefined} />
      {features.data && <PageView />}
    </div></Turn>
  );
}

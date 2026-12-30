import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { MotionProvider } from "@/components/ui/MotionProvider";
import { ScrollBar } from "@/components/ui/ScrollBar";
import { ToTop } from "@/components/ui/ToTop";
import { site } from "@/config/site";
import { getText } from "@/i18n";
import { locales } from "@/i18n/config";
import "../globals.css";

// Con opsz, los títulos usan el dibujo de Inter para tamaños grandes.
const letra = Inter({ subsets: ["latin"], axes: ["opsz"], variable: "--font-letra", display: "swap" });
type Props = { children: ReactNode; params: Promise<{ locale: string }> };

export const generateStaticParams = () => locales.map((locale) => ({ locale }));
export const viewport: Viewport = { themeColor: "#3b1c9c", colorScheme: "dark" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, locale } = await getText(params);
  return {
    metadataBase: new URL(site.url),
    title: { default: t.meta.title, template: "%s · Browscreen" },
    description: t.meta.description,
    robots: site.published ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } } : { index: false, follow: false },
    applicationName: site.name, category: "technology",
    verification: { google: site.verify.google ?? undefined, other: site.verify.bing ? { "msvalidate.01": site.verify.bing } : undefined },
    openGraph: { type: "website", siteName: site.name, locale: locale === "es" ? "es_ES" : "en_US", title: t.meta.title, description: t.meta.description, images: [{ url: `/social/${locale}/home.png`, width: 1200, height: 630, alt: "Browscreen" }] },
    twitter: { card: "summary_large_image" },
  };
}

export default async function RootLayout({ children, params }: Props) {
  const { locale } = await getText(params);
  return <html lang={locale} className={letra.variable} data-scroll-behavior="smooth"><body><MotionProvider>{children}<ScrollBar /><ToTop /></MotionProvider></body></html>;
}

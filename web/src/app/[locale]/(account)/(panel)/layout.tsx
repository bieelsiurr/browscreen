import type { ReactNode } from "react";
import { Turn } from "@/components/ui/Turn";
import { Tabs } from "@/features/account/Tabs";
import { getText } from "@/i18n";
import { getViewer } from "@/server/auth/viewer";

/** Cuenta y administración comparten los botones de arriba, que no se recargan al cambiar de página. Cada página comprueba la sesión. */
export default async function PanelLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { t, locale } = await getText(params), viewer = await getViewer();
  return <Turn><div className="flex flex-1 flex-col pt-24">{viewer && <Tabs t={t.account} locale={locale} admin={viewer.admin} />}{children}</div></Turn>;
}

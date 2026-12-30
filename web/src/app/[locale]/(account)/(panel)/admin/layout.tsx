import "./admin.css";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { Shell } from "@/features/admin/Shell";
import { requireAdmin } from "@/server/auth/viewer";
import { countOpen } from "@/server/reports";

export const metadata: Metadata = { title: { default: "Administración", template: "%s · Administración" } };

/** Panel privado, solo en español. Cada página y cada consulta vuelven a comprobar el permiso. */
export default async function AdminLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  await requireAdmin();
  if ((await params).locale !== "es") redirect("/es/admin");
  const reports = await countOpen();
  return <Suspense><Shell reports={reports}>{children}</Shell></Suspense>;
}

import type { ReactNode } from "react";
import { Turn } from "@/components/ui/Turn";
import { Band, type Guest } from "@/features/toys/Band";

/** Color de cada página: el de la franja del título y el del resto, más oscuro. */
export const tones = { violet: ["#3b1c9c", "#1f0d5e"], green: ["#0a6a4e", "#05392b"], red: ["#a5233f", "#4f0e1e"], blue: ["#0b4fa8", "#062a63"] } as const;
export type Tone = keyof typeof tones;

/** Marco común de las páginas interiores. `extra` va dentro de la franja, bajo el título. */
export function PageShell({ title, intro, tone = "violet", guest, extra, children }: { title: string; intro?: string; tone?: Tone; guest?: Guest; extra?: ReactNode; children: ReactNode }) {
  const [band, page] = tones[tone];
  return (
    <Turn><div style={{ background: page }}>
      <Band color={band} guest={guest}><h1 className="titular break-words">{title}</h1>{intro && <p className="mt-4 max-w-[60ch] text-xl text-white/90">{intro}</p>}{extra}</Band>
      <div className="wrap py-[clamp(3rem,4.5vw,5.5rem)]">{children}</div>
    </div></Turn>
  );
}

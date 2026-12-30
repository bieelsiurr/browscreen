import Link from "next/link";
import type { ComponentProps } from "react";

const looks = {
  neon: "bg-neon text-tinta hover:bg-white",
  ghost: "bg-white/10 text-white hover:bg-white/20",
  dark: "bg-black/25 text-white hover:bg-black/40",
};
export const buttonClass = (look: keyof typeof looks, className = "") =>
  `press inline-flex min-h-13 items-center justify-center gap-2.5 rounded-full px-6 text-[1.125rem] font-semibold ${looks[look]} ${className}`;
/** Botón pequeño. Encendido, marca la opción elegida. */
export const pillClass = (on = false) => `press inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold ${on ? "bg-neon text-tinta" : "bg-white/10 text-white hover:bg-white/20"}`;

export function ButtonLink({ look = "neon", className, ...props }: ComponentProps<typeof Link> & { look?: keyof typeof looks }) {
  return <Link className={buttonClass(look, className)} {...props} />;
}

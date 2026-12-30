"use client";
import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { LuLoaderCircle } from "react-icons/lu";

/** Botón de una acción: gira en cuanto se pulsa y no se puede repetir hasta que termina. */
export function Press({ children, className = "", ...props }: ComponentProps<"button">) {
  const { pending, data } = useFormStatus(), mine = pending && (!props.name || data?.get(props.name) === String(props.value));
  return <button {...props} aria-disabled={pending || undefined} aria-busy={mine || undefined} onClick={(event) => { if (pending) event.preventDefault(); }} className={`${className} aria-disabled:opacity-60`}>{mine && <LuLoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}{children}</button>;
}

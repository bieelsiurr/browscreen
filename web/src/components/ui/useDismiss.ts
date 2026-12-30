import { useEffect, type RefObject } from "react";

/** Cierra un menú al pulsar o enfocar fuera, y con Escape, que devuelve el foco a su botón. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, setOpen: (open: boolean) => void) {
  useEffect(() => {
    if (!open) return;
    const dismiss = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); ref.current?.querySelector("button")?.focus(); }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", close);
    };
  }, [ref, open, setOpen]);
}

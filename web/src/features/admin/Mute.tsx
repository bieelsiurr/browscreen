"use client";
import { useSyncExternalStore } from "react";
import { MUTE } from "@/components/PageView";
import { smallButton } from "./button";

const listen = (change: () => void) => { addEventListener("storage", change); addEventListener(MUTE, change); return () => { removeEventListener("storage", change); removeEventListener(MUTE, change); }; };
/** Deja de contar lo que se hace desde este navegador, para que el Admin no infle sus propias visitas. */
export function Mute() {
  const muted = useSyncExternalStore(listen, () => !!localStorage.getItem(MUTE), () => false);
  const change = () => { if (muted) localStorage.removeItem(MUTE); else localStorage.setItem(MUTE, "1"); dispatchEvent(new Event(MUTE)); };
  return <div className="flex flex-wrap items-center justify-between gap-4"><p className="max-w-[60ch] text-gris">{muted ? "Lo que haces en la web desde este navegador no se cuenta." : "Tus propias visitas desde este navegador se están contando."}</p><button type="button" aria-pressed={muted} onClick={change} className={smallButton}>{muted ? "Volver a contarlas" : "No contar las mías"}</button></div>;
}

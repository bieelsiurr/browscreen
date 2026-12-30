"use client";
import { useState } from "react";
import { LuCheck, LuSend } from "react-icons/lu";
import { buttonClass } from "@/components/ui/Button";
import type { Dictionary } from "@/i18n/es";

/** En móvil y tablet no se puede instalar la app: ofrece mandarse el enlace al PC. */
export function ShareLink({ t }: { t: Dictionary["hero"] }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const share = async () => {
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) return await navigator.share({ title: "Browscreen", url });
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch (error) {
      if ((error as Error).name !== "AbortError") setState("failed");
    }
  };
  return (
    <button data-cuenta="compartir" type="button" onClick={share} className={buttonClass("neon", "pointer-events-auto pointer-fine:hidden")}>
      {state === "copied" ? <LuCheck aria-hidden="true" /> : <LuSend aria-hidden="true" />}
      <span aria-live="polite">{state === "copied" ? t.copied : state === "failed" ? t.shareFailed : t.share}</span>
    </button>
  );
}

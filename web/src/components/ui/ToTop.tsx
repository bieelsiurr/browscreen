"use client";
import { useEffect } from "react";

/** Pulsar un enlace a la página en la que ya se está lleva arriba del todo. Next la da por abierta y no se mueve. */
export function ToTop() {
  useEffect(() => {
    const click = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest("a");
      if (!link || link.target || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.hasAttribute("download")) return;
      const { origin, pathname, search } = location;
      if (link.origin === origin && link.pathname === pathname && link.search === search && !link.href.includes("#")) scrollTo({ top: 0 });
    };
    addEventListener("click", click); return () => removeEventListener("click", click);
  }, []);
  return null;
}

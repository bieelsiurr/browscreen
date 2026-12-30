import { useRef, useState } from "react";

/** Una respuesta a la vista cada vez. La nueva entra cuando la anterior ha terminado de irse. */
export function useOne(first: number) {
  const [want, setWant] = useState(first), [shown, setShown] = useState(first), next = useRef(first), leaving = useRef(false);
  const pick = (i: number) => {
    const to = next.current === i ? -1 : i; next.current = to; setWant(to);
    if (leaving.current) return;
    if (shown === -1) setShown(to); else { leaving.current = true; setShown(-1); }
  };
  const left = () => { if (!leaving.current) return; leaving.current = false; setShown(next.current); };
  return { want, shown, pick, left };
}

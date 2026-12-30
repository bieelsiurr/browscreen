"use client";
import { Component, createContext, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Kind } from "./show";
import { useFlat } from "./useNear";

export const Painted = createContext<(ready: boolean) => void>(() => {});
const dimensions = { pc: [150, 104, "#ffc83d"], tv: [180, 112, "#ff6a4d"], tablet: [94, 120, "#a78bff"], phone: [70, 122, "#4fc8ff"] } as const;

function Friend({ kind, x, scale, tilt }: { kind: Kind; x: number; scale: number; tilt: number }) {
  const [w, h, color] = dimensions[kind], foot = Math.min(32, w / 4);
  return <g transform={`translate(${x} 182) scale(${scale})`} stroke="#062a2b" strokeWidth="4" strokeLinecap="round">
    <ellipse rx={w * .6} ry="9" fill="#00152a" opacity=".23" stroke="none" />
    {[-1, 1].map(side => <g key={side} transform={`scale(${side} 1)`}>
      <path d={`M${foot} -34v24`} strokeWidth="9" />
      <rect x={foot - 12} y="-18" width="31" height="18" rx="9" fill={color} />
    </g>)}
    <g transform={`translate(0 ${-h/2-26}) rotate(${tilt})`}>
      <path d={`M${-w/2} 7q-20 1 -18 21 M${w/2} 6q19 0 19 -23`} fill="none" strokeWidth="8" />
      <circle cx={-w/2-18} cy="30" r="9" fill="white" /><circle cx={w/2+19} cy="-20" r="9" fill="white" />
      <rect x={-w/2+3} y={-h/2+5} width={w} height={h} rx="16" fill="#789499" />
      <rect x={-w/2} y={-h/2} width={w} height={h} rx="16" fill="#f3fff9" />
      <rect x={-w/2+8} y={-h/2+8} width={w-16} height={h-16} rx="10" fill="#00ef98" />
      <path d={`M${12-w/2} ${24-h/2}q0 -12 12 -12h${w-36}L${12-w/2} 6Z`} fill="white" opacity=".22" stroke="none" />
      {[-1,1].map(side => <g key={side} transform={`translate(${side*Math.min(23,w*.17)} -7)`}><circle r="8" fill="white"/><circle r="3" fill="#062a2b" stroke="none"/></g>)}
      <path d="M-11 10q11 13 22 0" fill="none" />
    </g>
  </g>;
}

export class SceneError extends Component<{ children: ReactNode; reset: () => void }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.reset(); }
  render() { return this.state.failed ? null : this.props.children; }
}

type Props = { kind: Kind; layout?: "intro" | "house" | "pile" | "inline"; children: ReactNode };
/** Directo al 3D: hasta que pinta solo se ve el color de la sección. La ilustración queda para quien no puede tener 3D, o si la escena falla. */
export function Stage({ kind, layout = "inline", children }: Props) {
  const [ready, setReady] = useState(false), [mounted, setMounted] = useState(true), [failed, setFailed] = useState(false), [round, setRound] = useState(0);
  const box = useRef<HTMLDivElement>(null), losses = useRef({ count: 0, at: 0 }), flat = useFlat();
  const paint = useCallback((done: boolean) => {
    setReady(done); if (done) return setFailed(false);
    // El móvil puede quitar la gráfica a una página en segundo plano. Se vuelve a montar la escena, salvo si se repite seguido.
    const now = Date.now(), last = losses.current; losses.current = { count: now - last.at < 10_000 ? last.count + 1 : 1, at: now };
    if (losses.current.count > 2) return setFailed(true);
    const again = () => { if (document.hidden) return; document.removeEventListener("visibilitychange", again); setRound((n) => n + 1); };
    document.addEventListener("visibilitychange", again); again();
  }, []);
  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const touch = matchMedia("(pointer: coarse)").matches; let late = 0;
    // Liberar los lienzos lejanos evita acumular contextos y texturas en el teléfono. Las vecinas se quedan, para llegar a ellas ya listas.
    const far = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) setReady(false);
      setMounted(entry.isIntersecting);
    }, { rootMargin: "150% 0px" });
    // Si a los doce segundos de verse no hay escena, mejor el dibujo que nada.
    const seen = new IntersectionObserver(([entry]) => { clearTimeout(late); if (entry.isIntersecting) late = window.setTimeout(() => { if (!document.hidden) setFailed(true); }, 12_000); });
    if (touch) far.observe(box.current!);
    if (!ready) seen.observe(box.current!);
    return () => { clearTimeout(late); far.disconnect(); seen.disconnect(); };
  }, [ready]);
  const position = {
    intro: "portrait:top-[max(20rem,38%)] portrait:bottom-24 landscape:left-[40%] landscape:bottom-24",
    house: "portrait:top-[max(23rem,48%)] landscape:left-[36%]",
    pile: "top-[52%]",
    inline: "",
  }[layout];
  return <div ref={box} className="absolute inset-0">
    {!ready && (flat || failed) && <div aria-hidden="true" data-poster={kind} className={`pointer-events-none absolute inset-0 ${position}`}>
      <svg viewBox={layout === "pile" ? "0 0 360 200" : kind === "phone" || kind === "tablet" ? "70 0 220 200" : "40 0 280 200"} className="mx-auto h-full w-full max-w-[48rem]">
        {layout === "pile" ? <><Friend kind="tv" x={175} scale={1.1} tilt={-3}/><Friend kind="tablet" x={67} scale={.65} tilt={-9}/><Friend kind="phone" x={295} scale={.8} tilt={9}/></> :
          <Friend kind={kind} x={180} scale={1.08} tilt={-5}/>}
      </svg>
    </div>}
    <div className={ready ? "contents" : "invisible"}>
      <Painted.Provider key={round} value={paint}><SceneError reset={() => { setReady(false); setFailed(true); }}>{mounted && children}</SceneError></Painted.Provider>
    </div>
  </div>;
}

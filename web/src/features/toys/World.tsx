"use client";
import { Canvas, useThree, type RootState } from "@react-three/fiber";
import { Painted } from "./Stage";
import { painted as nextScene } from "./useNear";
import { Children, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

/* Sin esto, el lienzo no se mide hasta que se deja de bajar, y la escena llega vacía. */
const instant = { scroll: false, debounce: 0 };
/** El puntero, medido desde el lienzo y no desde la ventana. */
function aim(event: { clientX: number; clientY: number }, state: RootState) {
  const box = state.gl.domElement.getBoundingClientRect();
  state.pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
  state.raycaster.setFromCamera(state.pointer, state.camera);
}

/** Monta las piezas de una en una y deja respirar a la página entre medias. Todas de golpe la paraban. Hasta que no están todas no se dibuja nada. */
export function Gradual({ children, end }: { children: ReactNode; end?: ReactNode }) {
  const all = Children.toArray(children), [count, setCount] = useState(1), done = count >= all.length;
  useEffect(() => { if (done) return; const next = setTimeout(() => setCount(count + 1), 0); return () => clearTimeout(next); }, [count, done]);
  return <>{all.slice(0, count)}{done && end}</>;
}

/** Compila los materiales en segundo plano. Hacerlo en el primer fotograma bloqueaba la página, sobre todo en el móvil. */
function Warm({ done }: { done: (ready: true) => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let live = true;
    const go = () => { if (live) { live = false; done(true); } }, limit = setTimeout(go, 4000);
    gl.compileAsync(scene, camera).then(go, go);
    return () => { live = false; clearTimeout(limit); };
  }, [gl, scene, camera, done]);
  return null;
}

/** Lienzo 3D de una sección. Al cambiar de página la limpieza llega tarde, así que la caja puede faltar ya. Dibuja un momento al crearse, para quedar listo, y se detiene fuera de la pantalla. */
export function World({ area, fov, children, mobileDpr = 1.25 }: { mobileDpr?: number; area: RefObject<HTMLElement | null>; fov: number; children: ReactNode }) {
  const painted = useContext(Painted);
  const box = useRef<HTMLDivElement>(null), [seen, setSeen] = useState(true), [warm, setWarm] = useState(false), [shown, setShown] = useState(false), live = useRef(true);
  useLayoutEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => { if (!warm) return; const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { rootMargin: "10%" }), wait = setTimeout(() => { if (box.current) watch.observe(box.current); }, 150); return () => { clearTimeout(wait); watch.disconnect(); }; }, [warm]);
  return (
    <div ref={box} aria-hidden="true" className={`absolute inset-0 ${shown ? "animate-[aparece_.3s_ease-out]" : "opacity-0"}`}>
      <Canvas flat shadows="percentage" dpr={[1, matchMedia("(pointer: coarse)").matches ? mobileDpr : 1.75]} frameloop={warm && seen ? "always" : "never"} camera={{ fov, near: 0.1, far: 90 }} resize={instant} onCreated={(state) => { state.setEvents({ compute: aim });
        const canvas = state.gl.domElement;
        const firstFrame = () => {
          if (!state.gl.info.render.calls || state.gl.getContext().isContextLost()) return;
          canvas.dataset.ready = "1";
          setShown(true); painted(true); nextScene();
          state.scene.onAfterRender = () => {};
        };
        state.scene.onAfterRender = firstFrame;
        canvas.addEventListener("webglcontextlost", () => {
          if (!live.current) return; // Al desmontar, el lienzo suelta su contexto a propósito.
          delete canvas.dataset.ready;
          painted(false);
          state.scene.onAfterRender = firstFrame;
        });
      }} eventSource={area as RefObject<HTMLElement>} style={{ touchAction: "pan-y" }}><Gradual end={<Warm done={setWarm} />}>{children}</Gradual></Canvas>
    </div>
  );
}

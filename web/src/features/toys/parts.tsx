"use client";
/* En la escena 3D los objetos se mueven a mano en cada fotograma, fuera de React. */
/* eslint-disable react-hooks/immutability */
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import { MathUtils, Vector3, type Camera as Camera3, type Group, type PerspectiveCamera } from "three";
import { kinds, type Kind, type Show } from "./show";
import { sizes, Tile } from "./toys";

/** Punto de un muñeco del que sale su bocadillo. Mueve un elemento de la página, para que el texto sea texto. */
export function Voice({ node, y }: { node: RefObject<HTMLElement | null>; y: number }) {
  const spot = useRef<Group>(null), at = useMemo(() => new Vector3(), []);
  useFrame(({ camera, size }) => {
    if (!node.current || !spot.current) return;
    spot.current.getWorldPosition(at).project(camera);
    const half = node.current.offsetWidth / 2 + 10, x = ((at.x + 1) / 2) * size.width, fit = Math.max(half, Math.min(size.width - half, x));
    node.current.style.transform = `translate(${fit.toFixed(1)}px,${(((1 - at.y) / 2) * size.height).toFixed(1)}px) translate(-50%,-100%)`;
    node.current.style.setProperty("--tail", `${(x - fit).toFixed(0)}px`);
  });
  return <group ref={spot} position={[0, y, 0]} />;
}

/** Punto de la escena bajo el puntero, a una profundidad dada. */
export function onPlane(event: PointerEvent, z: number, out: Vector3, camera: Camera3, canvas: HTMLElement) {
  const box = canvas.getBoundingClientRect();
  out.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2, 0.5).unproject(camera).sub(camera.position);
  return out.multiplyScalar((z - camera.position.z) / out.z).add(camera.position);
}
/** Sigue un arrastre hasta que se suelta. Mientras dura, el dedo no desplaza la página. Con `share`, un gesto rápido hacia arriba o abajo sí la desplaza:
    se arrastra de lado o tras mantener un momento. `end` recibe si el gesto acabó siendo de la página. */
export function follow(move: (event: PointerEvent) => void, end: (scrolled: boolean) => void, share = false) {
  const began = performance.now(); let from: Touch | undefined, mine = !share;
  const first = (event: TouchEvent) => { from ??= event.touches[0]; };
  const still = (event: TouchEvent) => {
    const now = event.touches[0]; from ??= now;
    if (!mine) mine = performance.now() - began > 180 || Math.abs(now.clientX - from.clientX) > Math.abs(now.clientY - from.clientY);
    if (mine && event.cancelable) event.preventDefault();
  };
  const stop = (event: Event) => { removeEventListener("touchstart", first); removeEventListener("pointermove", move); removeEventListener("pointerup", stop); removeEventListener("pointercancel", stop); removeEventListener("touchmove", still); end(event.type === "pointercancel"); };
  addEventListener("touchstart", first, { passive: true }); addEventListener("pointermove", move); addEventListener("pointerup", stop); addEventListener("pointercancel", stop); addEventListener("touchmove", still, { passive: false });
}

const grow: Record<Kind, number> = { pc: 0.74, tv: 0.95, tablet: 0.58, phone: 0.46 };
/** La ventana que se pasan. Vuela en arco, se agarra con el ratón o el dedo y se queda con quien esté más cerca. */
export function Carrier({ show, toys, tile }: { show: Show; toys: RefObject<Partial<Record<Kind, Group | null>>>; tile: RefObject<Group | null> }) {
  const { camera, gl } = useThree(), goal = useMemo(() => new Vector3(), []), from = useMemo(() => new Vector3(), []), scale = useMemo(() => new Vector3(), []);
  const fly = useRef(1), last = useRef<Kind | null>(null), drag = useRef<Vector3 | null>(null);
  const place = (kind: Kind, out: Vector3) => { const toy = toys.current[kind]; if (!toy) return 1; out.set(0, sizes[kind].foot + sizes[kind].h * 0.07, sizes[kind].d / 2 + 0.55); toy.localToWorld(out); toy.getWorldScale(scale); return scale.x * grow[kind]; };
  useFrame(({ clock }, dt) => {
    const node = tile.current; if (!node) return;
    if (drag.current) { node.position.lerp(drag.current, 1 - Math.exp(-22 * dt)); node.rotation.z = MathUtils.damp(node.rotation.z, (drag.current.x - node.position.x) * -0.35, 10, dt); node.rotation.y = MathUtils.damp(node.rotation.y, 0, 8, dt); last.current = null; return; }
    const size = place(show.at, goal);
    if (last.current !== show.at) { fly.current = node.userData.set ? 0 : 1; from.copy(node.position); last.current = show.at; node.userData.set = true; node.userData.scale = node.scale.x; }
    fly.current = Math.min(1, fly.current + dt / 0.95);
    const u = fly.current, e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, lift = Math.sin(Math.PI * e) * (0.5 + from.distanceTo(goal) * 0.16);
    node.position.lerpVectors(from, goal, e); node.position.y += lift + (u === 1 ? Math.sin(clock.elapsedTime * 2) * 0.03 : 0); node.position.z += lift * 0.7;
    node.scale.setScalar(MathUtils.lerp(node.userData.scale ?? size, size, e)); node.rotation.z = Math.sin(Math.PI * 2 * e) * -0.22; node.rotation.y = MathUtils.damp(node.rotation.y, (toys.current[show.at]?.rotation.y ?? 0) * 0.6, 8, dt);
  });
  const point = (event: PointerEvent, z: number, out: Vector3) => onPlane(event, z, out, camera, gl.domElement);
  const start = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    const node = tile.current!, z = node.position.z + 0.7, grip = point(event.nativeEvent, z, new Vector3()).sub(node.position); grip.z = 0;
    drag.current = node.position.clone(); drag.current.z = z; show.hold(); document.body.style.cursor = "grabbing";
    const move = (next: PointerEvent) => { point(next, z, drag.current!).sub(grip); };
    const end = () => {
      document.body.style.cursor = "";
      const spot = new Vector3(), mine = node.position.clone().project(camera); let best: Kind = "pc", near = Infinity;
      for (const kind of kinds) if (toys.current[kind]) { place(kind, spot); spot.project(camera); const far = Math.hypot((spot.x - mine.x) * (camera as PerspectiveCamera).aspect, spot.y - mine.y); if (far < near) { near = far; best = kind; } }
      drag.current = null; show.send(best);
    };
    follow(move, end);
  };
  return <group ref={tile} onPointerDown={start} onClick={(event) => event.stopPropagation()} onPointerOver={(event) => { event.stopPropagation(); if (!drag.current) document.body.style.cursor = "grab"; }} onPointerOut={() => { if (!drag.current) document.body.style.cursor = ""; }}><Tile icon={show.icon} /></group>;
}

/** Cámara con encuadre propio para pantallas anchas y para móviles, y un poco de vida con el puntero. */
export function Camera({ wide, tall, sway = 0.5 }: { wide: [number, number, number, number, number, number]; tall: [number, number, number, number, number, number]; sway?: number }) {
  const to = useMemo(() => new Vector3(), []), eye = useMemo(() => new Vector3(), []), look = useMemo(() => new Vector3(), []);
  useFrame(({ camera, pointer, size }, dt) => {
    const aspect = size.width / size.height;
    const [x, y, z, a, b, c] = aspect <= 1 ? tall : wide;
    eye.set(x + pointer.x * sway, y + pointer.y * sway * 0.4, z * (aspect > 1 ? Math.max(1, 1.6 / aspect) : Math.max(1, 0.56 / aspect)));
    if (camera.userData.set) camera.position.lerp(eye, 1 - Math.exp(-4 * dt)); else { camera.position.copy(eye); camera.userData.set = true; }
    look.lerp(to.set(a, b, c), camera.userData.aim ? 1 - Math.exp(-4 * dt) : 1); camera.userData.aim = true; camera.lookAt(look);
  });
  return null;
}

"use client";
/* En la escena 3D los objetos se mueven a mano en cada fotograma, fuera de React. */
/* eslint-disable react-hooks/immutability, react-hooks/refs */
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { memo, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { CatmullRomCurve3, Color, ExtrudeGeometry, MathUtils, Shape, TubeGeometry, Vector3, type Group, type Mesh, type MeshPhysicalMaterial } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { reflections } from "./reflect";
import type { Icon, Kind, Mood } from "./show";

/* Las pantallas del logo, en juguete. El origen de cada una está en el suelo, entre los pies. */
export const INK = "#062a2b", NEON = "#00fc96";
export const sizes = {
  tv: { w: 3.3, h: 2.05, d: 0.42, bezel: 0.17, r: 0.24, foot: 0.42, shoe: "#ff6a4d" },
  pc: { w: 2.3, h: 1.6, d: 0.36, bezel: 0.15, r: 0.22, foot: 0.5, shoe: "#ffc83d" },
  tablet: { w: 1.3, h: 1.66, d: 0.26, bezel: 0.13, r: 0.22, foot: 0.3, shoe: "#a78bff" },
  phone: { w: 0.86, h: 1.5, d: 0.24, bezel: 0.1, r: 0.2, foot: 0.26, shoe: "#4fc8ff" },
} satisfies Record<Kind, object>;
export const top = (kind: Kind) => sizes[kind].foot + sizes[kind].h;

const damp = MathUtils.damp;
const tube = (points: [number, number][], radius: number) => new TubeGeometry(new CatmullRomCurve3(points.map(([x, y]) => new Vector3(x, y, 0))), 28, radius, 10);
const arc = (w: number, h: number) => Array.from({ length: 9 }, (_, i): [number, number] => { const u = i / 4 - 1; return [u * w, h * (u * u - 1)]; });
const lids = tube(arc(0.17, 0.09), 0.04), flat = tube([[-0.15, 0], [0, 0], [0.15, 0]], 0.045), smile = tube(arc(0.3, 0.2), 0.05);
const grin = (() => { const s = new Shape(); s.moveTo(-0.34, 0); s.quadraticCurveTo(0, 0.07, 0.34, 0); s.bezierCurveTo(0.32, -0.42, -0.32, -0.42, -0.34, 0); return new ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 3 }); })();

/** Las piezas iguales comparten forma: el montón repite muchas. */
const shapes = new Map<string, RoundedBoxGeometry>();
function rounded(w: number, h: number, d: number, r: number) {
  const key = `${w}|${h}|${d}|${r}`, found = shapes.get(key); if (found) return found;
  const made = new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2)); shapes.set(key, made); return made;
}

export function Box({ size: [w, h, d], r = 0.1, color, rough = 0.45, coat = 0.4, ...props }: { size: [number, number, number]; r?: number; color: string; rough?: number; coat?: number; position?: [number, number, number]; rotation?: [number, number, number] }) {
  const geometry = rounded(w, h, d, r);
  return <mesh geometry={geometry} castShadow receiveShadow {...props}><meshPhysicalMaterial color={color} roughness={rough} clearcoat={coat} clearcoatRoughness={0.25} /></mesh>;
}

/** Hacia dónde miran todos. Lo mueve el puntero o la ventana que se arrastra. En táctil, pasea solo. */
export type Gaze = RefObject<Vector3>;
export function Look({ gaze, focus }: { gaze: Gaze; focus?: RefObject<Group | null> }) {
  const moved = useRef(false), to = useMemo(() => new Vector3(), []);
  useFrame(({ pointer, camera, clock }, dt) => {
    if (pointer.x || pointer.y) moved.current = true;
    if (focus?.current) focus.current.getWorldPosition(to);
    else { const t = clock.elapsedTime * 0.5; to.set(moved.current ? pointer.x : Math.sin(t) * 0.6, moved.current ? pointer.y : Math.sin(t * 1.7) * 0.3, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(camera.position.length() * 0.62).add(camera.position); }
    gaze.current.lerp(to, 1 - Math.exp(-9 * dt));
  });
  return null;
}

const here = new Vector3();
const asleep = new Color("#3f7f6b"), awake = new Color(NEON);
export const Toy = memo(function Toy({ kind, mood, gaze, holding = false, wave = false, turn = 1, hands = true, onPress }: { kind: Kind; mood: Mood; gaze: Gaze; holding?: boolean; wave?: boolean; turn?: number; hands?: boolean; onPress?: () => void }) {
  const { w, h, d, bezel, r, foot, shoe } = sizes[kind];
  const body = useRef<Group>(null), face = useRef<Group>(null), eyes = useRef<Group>(null), whites = useRef<Group>(null), closed = useRef<Group>(null), screen = useRef<MeshPhysicalMaterial>(null), left = useRef<Mesh>(null), right = useRef<Mesh>(null);
  const mouths = useRef<Record<string, Mesh | null>>({}), seed = useMemo(() => ({ pc: 0, tv: 1.7, tablet: 3.1, phone: 4.4 })[kind], [kind]);
  const s = Math.min(w, h * 0.9) * (kind === "phone" ? 0.62 : 0.5) + (kind === "tv" ? 0.12 : 0.05);
  const gap = Math.min(0.34, (w - 2 * bezel) / s / 2 - 0.26);

  useFrame(({ clock }, dt) => {
    const b = body.current!, f = face.current!, t = clock.elapsedTime + seed, on = mood !== "sleep";
    b.parent!.getWorldPosition(here);
    const g = gaze.current, dz = Math.max(1.5, g.z - here.z), yaw = on ? MathUtils.clamp(Math.atan2(g.x - here.x, dz), -0.9, 0.9) : 0, pitch = on ? MathUtils.clamp(Math.atan2(g.y - here.y - h / 2, dz), -0.7, 0.7) : -0.25;
    b.rotation.y = damp(b.rotation.y, yaw * 0.38 * turn, 6, dt); b.rotation.x = damp(b.rotation.x, -pitch * 0.2 + (on ? 0 : 0.07), 6, dt);
    b.rotation.z = damp(b.rotation.z, mood === "happy" ? Math.sin(t * 2.4) * 0.03 : on ? 0 : 0.035, 5, dt);
    const breath = Math.sin(t * (on ? 2.2 : 1.1)) * (on ? 0.008 : 0.016);
    b.scale.set(1 - breath, 1 + breath, 1);
    f.position.x = damp(f.position.x, yaw * w * 0.13, 9, dt); f.position.y = damp(f.position.y, pitch * h * 0.14, 9, dt);
    whites.current!.position.x = damp(whites.current!.position.x, yaw * 0.045, 12, dt); whites.current!.position.y = damp(whites.current!.position.y, pitch * 0.045, 12, dt);
    const cycle = t % 4.6, blink = cycle < 0.16 ? Math.abs(cycle / 0.08 - 1) : 1, open = on ? (mood === "wow" ? 1.22 : 1) : 0;
    const e = damp(eyes.current!.userData.open ?? open, open, 14, dt); eyes.current!.userData.open = e;
    eyes.current!.scale.set(Math.max(0.001, e > 0.3 ? 0.8 + e * 0.2 : e), Math.max(0.001, e * blink), 1); closed.current!.visible = e < 0.35;
    const which = { sleep: "flat", look: "smile", happy: "grin", wow: "wow" }[mood];
    for (const [name, mesh] of Object.entries(mouths.current)) if (mesh) { const k = damp(mesh.scale.x, name === which ? 1 : 0.001, 16, dt); mesh.scale.setScalar(k); mesh.visible = k > 0.04; }
    const m = screen.current!; m.color.lerp(on ? awake : asleep, 1 - Math.exp(-7 * dt)); m.emissive.copy(m.color); m.emissiveIntensity = damp(m.emissiveIntensity, on ? 0.5 : 0.04, 7, dt);
    if (left.current && right.current) {
      const y = foot + h * 0.42, up = wave && on, hold = holding && on;
      const put = (hand: Mesh, side: number, lift: boolean) => {
        const x = hold ? side * w * 0.27 : side * (w / 2 + (lift ? 0.34 : 0.2)) + (lift ? Math.sin(t * 9) * 0.1 : 0);
        hand.position.x = damp(hand.position.x, x, 9, dt); hand.position.y = damp(hand.position.y, hold ? foot + h * 0.12 : lift ? foot + h * 0.86 : (on ? y : foot + h * 0.2) + Math.sin(t * 2 + side) * 0.03, 9, dt); hand.position.z = damp(hand.position.z, hold ? d / 2 + 0.62 : 0.12, 9, dt);
      };
      put(left.current, -1, false); put(right.current, 1, up && !hold);
    }
  });

  const mouth = (name: string) => (mesh: Mesh | null) => { mouths.current[name] = mesh; };
  const ink = <meshPhysicalMaterial color={INK} roughness={0.35} clearcoat={0.6} />;
  return (
    <group onClick={onPress && ((event: ThreeEvent<MouseEvent>) => { event.stopPropagation(); onPress(); })} onPointerOver={onPress && (() => { if (document.body.style.cursor !== "grabbing") document.body.style.cursor = "pointer"; })} onPointerOut={onPress && (() => { if (document.body.style.cursor !== "grabbing") document.body.style.cursor = ""; })}>
      {kind === "pc"
        ? <><Box size={[0.5, 0.6, 0.22]} r={0.08} color="#e4f3ec" position={[0, 0.34, -0.06]} /><Box size={[1.35, 0.16, 0.8]} r={0.08} color={shoe} position={[0, 0.08, 0]} /></>
        : [-1, 1].map((side) => <group key={side} position={[side * w * 0.25, 0, 0]}><mesh position={[0, foot * 0.62, 0]} castShadow><capsuleGeometry args={[0.085, foot * 0.7, 6, 14]} /><meshPhysicalMaterial color="#e4f3ec" roughness={0.4} /></mesh><Box size={[0.34, 0.2, 0.5]} r={0.1} color={shoe} position={[side * 0.03, 0.1, 0.08]} /></group>)}
      <group ref={body} position={[0, foot, 0]}>
        <group position={[0, h / 2, 0]}>
          <Box size={[w, h, d]} r={r * 0.75} color="#f3fff9" rough={0.24} coat={0.9} />
          <Box size={[w - bezel * 1.5, h - bezel * 1.5, 0.06]} r={0.03} color={INK} position={[0, 0, d / 2 - 0.012]} />
          <mesh position={[0, 0, d / 2 + 0.018]}><ScreenShape w={w - 2 * bezel} h={h - 2 * bezel} r={r * 0.6} /><meshPhysicalMaterial ref={screen} color={asleep} emissive={asleep} emissiveIntensity={0.06} roughness={0.3} clearcoat={0.7} clearcoatRoughness={0.2} /></mesh>
          <group position={[0, 0, d / 2 + 0.055]} scale={s}><group ref={face}>
            <group ref={eyes} position={[0, 0.16, 0]}>
              {[-1, 1].map((side) => <mesh key={side} position={[side * gap, 0, 0]} scale={[1, 1, 0.22]}><sphereGeometry args={[0.175, 32, 20]} />{ink}</mesh>)}
              <group ref={whites}>{[-1, 1].map((side) => <mesh key={side} position={[side * gap, 0, 0.022]} scale={[1, 1, 0.24]}><sphereGeometry args={[0.122, 32, 20]} /><meshPhysicalMaterial color="#fff" emissive="#fff" emissiveIntensity={0.35} roughness={0.15} clearcoat={1} /></mesh>)}</group>
            </group>
            <group ref={closed} position={[0, 0.16, 0]} visible={false}>{[-1, 1].map((side) => <mesh key={side} geometry={lids} position={[side * gap, 0, 0]}>{ink}</mesh>)}</group>
            <group position={[0, -0.2, 0]} scale={kind === "phone" || kind === "tablet" ? 0.86 : 1}>
              <mesh ref={mouth("flat")} geometry={flat} position={[0, -0.06, 0]} scale={0.001}>{ink}</mesh><mesh ref={mouth("smile")} geometry={smile} position={[0, 0.06, 0]} scale={0.001}>{ink}</mesh><mesh ref={mouth("grin")} geometry={grin} position={[0, 0.05, -0.02]} scale={0.001}>{ink}</mesh>
              <mesh ref={mouth("wow")} position={[0, -0.05, 0]} scale={0.001}><cylinderGeometry args={[0.12, 0.12, 0.05, 28]} /><meshBasicMaterial visible={false} /><mesh scale={[0.8, 1, 0.24]}><sphereGeometry args={[0.15, 24, 16]} />{ink}</mesh></mesh>
            </group>
          </group></group>
        </group>
      </group>
      {hands && <>{([["l", left, -1], ["r", right, 1]] as const).map(([key, ref, side]) => <mesh key={key} ref={ref} castShadow position={[side * (w / 2 + 0.2), foot + h * 0.4, 0.12]}><sphereGeometry args={[kind === "tv" ? 0.19 : 0.155, 24, 18]} /><meshPhysicalMaterial color="#f3fff9" roughness={0.3} clearcoat={0.8} /></mesh>)}</>}
    </group>
  );
});

function ScreenShape({ w, h, r }: { w: number; h: number; r: number }) {
  const geometry = useMemo(() => { const s = new Shape(), x = w / 2 - 0.02, y = h / 2 - 0.02; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return new ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 10 }); }, [w, h, r]);
  return <primitive object={geometry} attach="geometry" />;
}

export const tints: Record<Icon, string> = { film: "#ff6a4d", code: "#8f7bff", chat: "#4fc8ff", game: "#ffc83d", notes: "#ff8fc4", slides: "#ff6a4d" };
/** Una ventana del PC, convertida en ficha. */
export const Tile = memo(function Tile({ icon }: { icon: Icon }) {
  const white = "#ffffff", bar = (x: number, y: number, w: number, color = white) => <Box key={`${x}${y}`} size={[w, 0.075, 0.06]} r={0.03} color={color} position={[x, y, 0.09]} />;
  return (
    <group>
      <Box size={[1.24, 0.94, 0.15]} r={0.07} color="#f3fff9" rough={0.25} coat={0.9} />
      <Box size={[1.12, 0.66, 0.05]} r={0.025} color={tints[icon]} rough={0.35} position={[0, -0.07, 0.06]} />
      {["#ff6a4d", "#ffc83d", "#1fcf86"].map((color, i) => <mesh key={color} position={[-0.5 + i * 0.12, 0.355, 0.08]} scale={[1, 1, 0.5]}><sphereGeometry args={[0.04, 16, 12]} /><meshStandardMaterial color={color} roughness={0.4} /></mesh>)}
      {icon === "film" && <mesh position={[-0.02, -0.07, 0.11]} rotation={[Math.PI / 2, Math.PI / 2, 0]} castShadow><cylinderGeometry args={[0.2, 0.2, 0.09, 3]} /><meshPhysicalMaterial color={white} roughness={0.3} clearcoat={0.6} /></mesh>}
      {icon === "code" && <>{bar(-0.28, 0.1, 0.3)}{bar(0.12, 0.1, 0.34, "#ffe08a")}{bar(-0.12, -0.07, 0.42)}{bar(0.24, -0.07, 0.18, NEON)}{bar(-0.22, -0.24, 0.42)}</>}
      {icon === "chat" && <><Box size={[0.56, 0.17, 0.08]} r={0.04} color={white} position={[-0.18, 0.07, 0.09]} /><Box size={[0.5, 0.17, 0.08]} r={0.04} color={INK} position={[0.22, -0.2, 0.09]} /></>}
      {icon === "game" && <><Box size={[0.32, 0.11, 0.08]} r={0.03} color={INK} position={[-0.25, -0.07, 0.09]} /><Box size={[0.11, 0.32, 0.08]} r={0.03} color={INK} position={[-0.25, -0.07, 0.09]} />{[[0.18, -0.14], [0.36, 0]].map(([x, y]) => <mesh key={x} position={[x, y, 0.09]} scale={[1, 1, 0.5]}><sphereGeometry args={[0.085, 20, 14]} /><meshPhysicalMaterial color={INK} roughness={0.3} clearcoat={0.6} /></mesh>)}</>}
      {icon === "slides" && [[-0.3, 0.2], [0, 0.34], [0.3, 0.46]].map(([x, h]) => <Box key={x} size={[0.18, h, 0.07]} r={0.03} color={x > 0 ? "#ffe08a" : white} position={[x, -0.32 + h / 2, 0.09]} />)}
      {icon === "notes" && <>{bar(-0.12, 0.1, 0.62)}{bar(-0.05, -0.07, 0.76)}{bar(-0.2, -0.24, 0.46)}</>}
    </group>
  );
});

/** Luz de estudio, siempre la misma: reflejos suaves, un foco con sombra y un contraluz del color de la escena. */
export function Studio({ rim, ambient = 0.3, at = [5, 9, 9], span = 11 }: { rim: string; ambient?: number; at?: [number, number, number]; span?: number }) {
  const gl = useThree((state) => state.gl), scene = useThree((state) => state.scene);
  const touch = matchMedia("(pointer: coarse)").matches, shadow = touch ? 1024 : 2048;
  useLayoutEffect(() => {
    // Leer el registro de cada shader obliga a esperar a la gráfica. Solo hace falta al desarrollar.
    gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    scene.environment = reflections(); scene.environmentIntensity = ambient;
    return () => { scene.environment = null; };
  }, [gl, scene, ambient]);
  return (
    <>
      <directionalLight position={at} intensity={1.75} color="#fff8ee" castShadow shadow-mapSize={[shadow, shadow]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={7} shadow-camera-left={-span} shadow-camera-right={span} shadow-camera-top={span} shadow-camera-bottom={-span} shadow-camera-far={40} />
      <directionalLight position={[-7, 5, -4]} intensity={1.7} color={rim} />
    </>
  );
}

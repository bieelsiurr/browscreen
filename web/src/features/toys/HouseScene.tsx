"use client";
import { useFrame } from "@react-three/fiber";
import { useRef, type ReactNode, type RefObject } from "react";
import { MathUtils, Vector3, type Group } from "three";
import { Carrier, Voice } from "./parts";
import { calm, kinds, type Kind, type Show } from "./show";
import { Box, Look, Studio, top, Toy } from "./toys";
import { World } from "./World";

const wall = "#00705a", floor = "#005846", wood = "#00936f", dark = "#005a47";
const spots: Record<Kind, { at: [number, number, number]; turn: number; scale: number }> = {
  tv: { at: [2.9, 1.62, -0.1], turn: 0, scale: 1 }, pc: { at: [7, 2.02, 0.1], turn: -0.2, scale: 0.92 },
  tablet: { at: [1.95, 0.28, 1.22], turn: 0.05, scale: 0.8 }, phone: { at: [-0.35, 0.98, 1.1], turn: 0.25, scale: 0.92 },
};

function Drawer({ open }: { open: boolean }) {
  const node = useRef<Group>(null);
  useFrame((_, dt) => { node.current!.position.z = MathUtils.damp(node.current!.position.z, open ? 1.2 : 1.05, 6, dt); });
  return <group ref={node} position={[1.95, 0.82, 1.05]}><Box size={[1.75, 0.95, 0.14]} r={0.06} color={wood} position={[0, -0.12, 0.55]} /><Box size={[1.6, 0.1, 1]} color={dark} position={[0, -0.5, 0]} />{[-1, 1].map((x) => <Box key={x} size={[0.09, 0.7, 1]} r={0.03} color={dark} position={[x * 0.8, -0.16, 0]} />)}<Box size={[0.5, 0.1, 0.1]} r={0.05} color="#ffc83d" position={[0, -0.02, 0.66]} /></group>;
}

function Furniture() {
  return (
    <>
      <mesh position={[2, 0, 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[70, 14]} /><meshLambertMaterial color={floor} /></mesh>
      <mesh position={[2, 8, -1.6]} receiveShadow><planeGeometry args={[70, 24]} /><meshLambertMaterial color={wall} /></mesh>
      <Box size={[70, 0.34, 0.12]} r={0.05} color={dark} position={[2, 0.17, -1.52]} />
      {/* Mueble de la tele, con el cajón */}
      <group><Box size={[4.7, 0.16, 1.7]} r={0.07} color={wood} position={[2.95, 1.54, -0.1]} /><Box size={[4.5, 0.14, 1.5]} color={wood} position={[2.95, 0.24, -0.1]} />{[0.78, 5.12].map((x) => <Box key={x} size={[0.14, 1.3, 1.5]} r={0.05} color={wood} position={[x, 0.86, -0.1]} />)}<Box size={[0.12, 1.3, 1.4]} r={0.05} color={wood} position={[2.95, 0.86, -0.12]} /><Box size={[4.4, 1.2, 0.08]} color={dark} position={[2.95, 0.88, -0.8]} /><Box size={[2, 1.12, 0.1]} r={0.05} color={wood} position={[4.03, 0.88, 0.62]} /><Box size={[0.1, 0.4, 0.1]} r={0.05} color="#ffc83d" position={[3.3, 0.9, 0.72]} /></group>
      {/* Escritorio */}
      <Box size={[3.4, 0.16, 1.9]} r={0.07} color="#ff6a4d" position={[7.1, 1.94, 0]} />{[[5.65, 0.7], [8.55, 0.7], [5.65, -0.7], [8.55, -0.7]].map(([x, z]) => <Box key={`${x}${z}`} size={[0.17, 1.9, 0.17]} r={0.07} color="#e2553b" position={[x, 0.95, z]} />)}
      <mesh position={[8.35, 2.25, 0.45]} castShadow><cylinderGeometry args={[0.17, 0.15, 0.42, 28]} /><meshPhysicalMaterial color="#ffc83d" roughness={0.3} clearcoat={0.7} /></mesh>
      {/* Puf del móvil */}
      <mesh position={[-0.35, 0.5, 1.1]} castShadow receiveShadow><cylinderGeometry args={[0.86, 0.94, 0.96, 48]} /><meshStandardMaterial color="#8f7bff" roughness={0.85} /></mesh>
      <mesh position={[-0.35, 0.94, 1.1]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[0.8, 0.07, 14, 48]} /><meshStandardMaterial color="#a897ff" roughness={0.8} /></mesh>
      {/* Lámpara */}
      <group position={[5.32, 0, -0.95]}><mesh position={[0, 0.06, 0]} castShadow><cylinderGeometry args={[0.48, 0.52, 0.12, 36]} /><meshPhysicalMaterial color="#ffc83d" roughness={0.35} /></mesh><mesh position={[0, 2, 0]} castShadow><cylinderGeometry args={[0.05, 0.05, 4, 16]} /><meshPhysicalMaterial color="#ffc83d" roughness={0.35} /></mesh><mesh position={[0, 4.15, 0]} castShadow><cylinderGeometry args={[0.42, 0.78, 0.86, 40, 1, true]} /><meshStandardMaterial color="#ffe3a0" emissive="#ffb84d" emissiveIntensity={0.9} side={2} /></mesh><pointLight position={[0, 4, 0.2]} intensity={26} distance={9} color="#ffc46b" /></group>
      {/* Cuadro y planta */}
      <group position={[8.5, 5.5, -1.5]}><Box size={[1.7, 1.2, 0.12]} r={0.05} color="#f3fff9" /><Box size={[1.46, 0.96, 0.06]} r={0.02} color="#ff8fc4" position={[0, 0, 0.06]} /><mesh position={[0.3, 0.12, 0.1]}><circleGeometry args={[0.2, 32]} /><meshStandardMaterial color="#ffc83d" /></mesh><Box size={[0.9, 0.12, 0.03]} r={0.015} color="#062a2b" position={[-0.1, -0.25, 0.1]} /></group>
      <group position={[9.6, 0, -0.5]}><mesh position={[0, 0.42, 0]} castShadow><cylinderGeometry args={[0.52, 0.4, 0.84, 36]} /><meshPhysicalMaterial color="#4fc8ff" roughness={0.35} clearcoat={0.6} /></mesh>{[[-0.5, 1.7, 0.45], [0, 2.15, 0], [0.45, 1.6, -0.42], [-0.15, 1.4, 0.15]].map(([x, y, tilt]) => <mesh key={x} position={[x * 0.8, y, 0]} rotation={[0, 0, tilt]} scale={[0.32, 0.95, 0.14]} castShadow><sphereGeometry args={[1, 24, 18]} /><meshPhysicalMaterial color="#1fcf86" roughness={0.45} clearcoat={0.3} /></mesh>)}</group>
      <mesh position={[3.4, 0.02, 2.8]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.9, 0.62, 1]} receiveShadow><circleGeometry args={[2.3, 64]} /><meshLambertMaterial color="#00a37a" /></mesh>
    </>
  );
}

export function HouseScene({ area, show, bubble, near }: { area: RefObject<HTMLElement | null>; show: Show; bubble: RefObject<HTMLDivElement | null>; near: boolean }) {
  const gaze = useRef(new Vector3(3, 3, 9)), toys = useRef<Partial<Record<Kind, Group | null>>>({}), tile = useRef<Group>(null), out = show.at === "tablet" || show.held;
  return (
    <World area={area} fov={27}>
      <Studio rim="#7dffd0" at={[1, 10, 9]} /><Visit at={show.at} near={near} /><Look gaze={gaze} focus={show.held ? tile : undefined} />
      <Furniture /><Drawer open={out} />
      {kinds.map((kind) => (
        <Resident key={kind} kind={kind} up={kind !== "tablet" || out} hook={(node) => { toys.current[kind] = node; }}>
          <Toy kind={kind} mood={kind === "tablet" && show.mood(kind) === "sleep" ? "look" : show.mood(kind)} gaze={gaze} holding={show.at === kind && !show.held} wave={show.held} hands={kind !== "tablet" || out} onPress={() => show.send(kind)} />
          {show.at === kind && <Voice node={bubble} y={top(kind) + 0.12} />}
        </Resident>
      ))}
      <Carrier show={show} toys={toys} tile={tile} />
    </World>
  );
}
/** La cámara se acerca a quien tiene la ventana y lo deja a la derecha del texto. En vertical, debajo. */
const heads: Record<Kind, [number, number]> = { tv: [2.9, 2.9], pc: [7, 3.2], tablet: [2.1, 2], phone: [-0.2, 2] };
function Visit({ at, near }: { at: Kind; near: boolean }) {
  const eye = useRef(new Vector3()), to = useRef(new Vector3()), look = useRef(new Vector3()), ready = useRef(false);
  useFrame(({ camera, pointer, size }, dt) => {
    const aspect = size.width / size.height, [x, y] = heads[at], tan = Math.tan((13.5 * Math.PI) / 180);
    if (aspect < 1) { const z = Math.max(near ? 17 : 21, 11.5 / aspect * (near ? 1 : 1.15)), low = z * tan * 0.44; to.current.set(x, y + low, 0); eye.current.set(x, y + low + 0.6, z); }
    else if (near) { const z = 13.2 * Math.max(1, 1.5 / aspect), side = z * tan * aspect * 0.36; to.current.set(x - side, y + 0.15, 0); eye.current.set(x - side + pointer.x * 0.4, y + 0.9 + pointer.y * 0.2, z); }
    else { const z = 20.2 * Math.max(1, 1.6 / aspect); to.current.set(1.5, 2.75, 0); eye.current.set(1.35 + pointer.x * 0.5, 3.9 + pointer.y * 0.2, z); }
    const k = !ready.current || calm() ? 1 : 1 - Math.exp(-3.2 * dt); ready.current = true;
    camera.position.lerp(eye.current, k); look.current.lerp(to.current, k); camera.lookAt(look.current);
  });
  return null;
}
function Resident({ kind, up, hook, children }: { kind: Kind; up: boolean; hook: (node: Group | null) => void; children: ReactNode }) {
  const node = useRef<Group>(null), { at, turn, scale } = spots[kind];
  useFrame((_, dt) => { node.current!.position.y = MathUtils.damp(node.current!.position.y, at[1] + (up ? 0.62 : 0) * Number(kind === "tablet"), 6, dt); });
  return <group ref={(value) => { node.current = value; hook(value); }} position={at} rotation={[0, turn, 0]} scale={scale}>{children}</group>;
}

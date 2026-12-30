"use client";
import { useFrame } from "@react-three/fiber";
import { useRef, type ReactNode, type RefObject } from "react";
import { Color, MathUtils, Vector3, type Group, type Mesh, type MeshStandardMaterial } from "three";
import { Camera, Carrier } from "./parts";
import { kinds, type Kind, type Show } from "./show";
import { Look, Studio, Toy } from "./toys";
import { World } from "./World";

const big: Record<Kind, number> = { tv: 1.42, tablet: 1.86, phone: 2, pc: 1.7 };
const ring: Kind[] = ["tv", "tablet", "phone", "pc"];
const slots: [number, number, number][] = [[2.6, 0, 2.4], [7, 0, -2.6], [5, 3.7, -5.6], [0.5, 1.7, -4.6]];

function Place({ kind, chosen, hook, children }: { kind: Kind; chosen: Kind; hook: (node: Group | null) => void; children: ReactNode }) {
  const node = useRef<Group>(null), slot = (ring.indexOf(kind) - ring.indexOf(chosen) + 4) % 4, front = slot === 0;
  useFrame((_, dt) => { const n = node.current!, [x, y, z] = slots[slot]; n.position.x = MathUtils.damp(n.position.x, x, 4, dt); n.position.z = MathUtils.damp(n.position.z, z, 4, dt); n.position.y = MathUtils.damp(n.position.y, y, 4, dt); n.scale.setScalar(MathUtils.damp(n.scale.x, front ? big[kind] : kind === "tv" ? 0.95 : 1.12, 4, dt)); });
  return <group ref={(value) => { node.current = value; hook(value); }} position={slots[(ring.indexOf(kind) + 4) % 4]}>{children}</group>;
}
/** Suelo y fondo sin esquina. Cambian de color con quien habla. */
function Backdrop({ color }: { color: string }) {
  const floor = useRef<Mesh>(null), disc = useRef<Mesh>(null), plinths = useRef<(Mesh | null)[]>([]), to = useRef(new Color());
  useFrame(({ scene }, dt) => {
    const k = 1 - Math.exp(-3.5 * dt); to.current.set(color); (scene.background as Color).lerp(to.current, k); scene.fog?.color.copy(scene.background as Color);
    (floor.current!.material as MeshStandardMaterial).color.copy(scene.background as Color); (disc.current!.material as MeshStandardMaterial).color.copy(scene.background as Color).offsetHSL(0, 0, 0.07);
    for (const mesh of plinths.current) if (mesh) (mesh.material as MeshStandardMaterial).color.copy(scene.background as Color).offsetHSL(0, 0, 0.05);
  });
  return (
    <>
      <color attach="background" args={[color]} /><fog attach="fog" args={[color, 22, 42]} />
      <mesh ref={floor} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[120, 80]} /><meshLambertMaterial /></mesh>
      <mesh ref={disc} position={[2.5, 0.01, 2.4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[3.5, 96]} /><meshLambertMaterial /></mesh>
      {slots.slice(2).map(([x, y, z], i) => <mesh key={x} ref={(mesh) => { plinths.current[i] = mesh; }} position={[x, y / 2, z]} castShadow receiveShadow><cylinderGeometry args={[1.75, 1.75, y, 64]} /><meshLambertMaterial /></mesh>)}
    </>
  );
}

export function IntroScene({ area, show, tones }: { area: RefObject<HTMLElement | null>; show: Show; tones: Record<Kind, string> }) {
  const gaze = useRef(new Vector3(3, 3, 9)), toys = useRef<Partial<Record<Kind, Group | null>>>({}), tile = useRef<Group>(null);
  return (
    <World area={area} fov={30}>
      <Studio rim="#ffffff" at={[-4, 11, 11]} span={13} /><Camera wide={[0.4, 3.6, 16.5, 0.5, 2.05, 0]} tall={[2.6, 4.6, 22, 2.6, 3.55, 0]} sway={0.7} /><Look gaze={gaze} focus={show.held ? tile : undefined} /><Backdrop color={tones[show.at]} />
      {kinds.map((kind) => <Place key={kind} kind={kind} chosen={show.at} hook={(node) => { toys.current[kind] = node; }}><Toy kind={kind} mood={show.mood(kind)} gaze={gaze} holding={show.at === kind && !show.held} wave={show.held} onPress={() => show.send(kind)} /></Place>)}
      <Carrier show={show} toys={toys} tile={tile} />
    </World>
  );
}

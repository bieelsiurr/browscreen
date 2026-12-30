"use client";
import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import { MathUtils, Vector3, type Group } from "three";
import { Voice } from "./parts";
import type { Kind } from "./show";
import { Look, sizes, Studio, top, Toy } from "./toys";
import { World } from "./World";

type Props = { kind: Kind; asleep: boolean; bubble: RefObject<HTMLDivElement | null> };
function One({ kind, asleep, bubble }: Props) {
  const gaze = useRef(new Vector3(-3, 1.5, 8)), node = useRef<Group>(null);
  // Todos ocupan lo mismo en su hueco, con sitio encima para el bocadillo.
  const fit = Math.max(sizes[kind].w + 0.9, top(kind) + 1.25);
  useFrame(({ camera }, dt) => { camera.position.set(0, fit * 0.5 + 0.35, fit * 2.45); camera.lookAt(0, fit * 0.5 - 0.22, 0); node.current!.rotation.y = MathUtils.damp(node.current!.rotation.y, -0.26, 3, dt); });
  return (
    <>
      <Studio rim="#ffffff" at={[4, 8, 8]} span={6} /><Look gaze={gaze} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[40, 12]} /><shadowMaterial opacity={0.3} /></mesh>
      <group ref={node}><Toy kind={kind} mood={asleep ? "sleep" : "happy"} gaze={gaze} wave={!asleep} /><Voice node={bubble} y={top(kind) + 0.14} /></group>
    </>
  );
}
export function GuestScene({ area, ...props }: Props & { area: RefObject<HTMLElement | null> }) { return <World area={area} fov={24}><One key={props.kind} {...props} /></World>; }

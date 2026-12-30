"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import { MathUtils, Vector3, type Group } from "three";
import { Voice } from "./parts";
import type { Kind } from "./show";
import { Box, INK, Look, NEON, Studio, Tile, top, Toy } from "./toys";
import { World } from "./World";

const cast: Kind[] = ["pc", "tv", "tablet"];
type Props = { step: number; setStep: (step: number) => void; bubble: RefObject<HTMLDivElement | null> };
function Row({ step, setStep, bubble }: Props) {
  const { size, camera } = useThree(), aspect = size.width / size.height, gaze = useRef(new Vector3(0, 2, 8)), nodes = useRef<(Group | null)[]>([]);
  // En ancho, cada muñeco cae encima de su paso. En estrecho se juntan.
  const height = Math.max(3.8, 9.4 / aspect), space = Math.min(6, (height * aspect) / 3.25), far = height / 2 / Math.tan((24 * Math.PI) / 360);
  useFrame((_, dt) => {
    camera.position.set(0, height * 0.5 + 0.5, far); camera.lookAt(0, height * 0.5 - 0.22, 0);
    nodes.current.forEach((node, i) => { if (node) { const s = MathUtils.damp(node.scale.x, i === step ? 1.12 : 0.88, 7, dt); node.scale.setScalar(s); node.position.z = MathUtils.damp(node.position.z, i === step ? 0.5 : -0.5, 7, dt); } });
  });
  return (
    <>
      <Studio rim="#c9b6ff" at={[-3, 9, 10]} span={12} /><Look gaze={gaze} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[90, 14]} /><shadowMaterial opacity={0.28} /></mesh>
      {cast.map((kind, i) => (
        <group key={kind} ref={(node) => { nodes.current[i] = node; }} position={[(i - 1) * space, 0, 0]} scale={0.88}>
          <Toy kind={kind} mood={i === step ? "happy" : i < step ? "look" : "sleep"} gaze={gaze} holding={i === 0 && step === 0} hands={i === step} wave={i === step && i > 0} onPress={() => setStep(i)} />
          {i === 0 && step === 0 && <group position={[0, 0.75, 1]} scale={0.7}><Tile icon="code" /></group>}
          {i === 1 && step === 1 && <Address />}
          {i === step && <Voice node={bubble} y={top(kind) + 0.12} />}
        </group>
      ))}
    </>
  );
}
/** Barra de direcciones, el único mando que hace falta allí. */
const Address = () => <group position={[0, 0.72, 0.62]}><Box size={[2.1, 0.42, 0.14]} r={0.07} color="#f3fff9" /><Box size={[1.3, 0.11, 0.05]} r={0.025} color={INK} position={[-0.14, 0, 0.08]} /><Box size={[0.26, 0.26, 0.05]} r={0.025} color={NEON} position={[0.83, 0, 0.08]} /></group>;

export function StepsScene({ area, ...props }: Props & { area: RefObject<HTMLElement | null> }) { return <World area={area} fov={24}><Row {...props} /></World>; }

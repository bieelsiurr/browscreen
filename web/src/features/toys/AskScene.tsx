"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState, type RefObject } from "react";
import { MathUtils, Vector3, type Group } from "three";
import { Look, Studio, Toy } from "./toys";
import { World } from "./World";

function Friend({ open }: { open: number }) {
  const gaze = useRef(new Vector3(3, 2, 8)), node = useRef<Group>(null), jump = useRef(0), [talk, setTalk] = useState(true);
  useEffect(() => { jump.current = 1; const on = setTimeout(() => setTalk(open >= 0), 0), off = setTimeout(() => setTalk(false), 2600); return () => { clearTimeout(on); clearTimeout(off); }; }, [open]);
  useFrame(({ camera }, dt) => {
    camera.position.set(0, 1.6, 6.9); camera.lookAt(0, 1.16, 0);
    jump.current = Math.max(0, jump.current - dt / 0.5); node.current!.position.y = Math.sin(Math.PI * jump.current) * 0.28; node.current!.rotation.y = MathUtils.damp(node.current!.rotation.y, 0.32, 4, dt);
  });
  return <><Studio rim="#ffb3c4" at={[-3, 8, 8]} span={6} /><Look gaze={gaze} /><mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[40, 12]} /><shadowMaterial opacity={0.3} /></mesh><group ref={node} scale={1.2}><Toy kind="phone" mood={talk ? "happy" : "look"} gaze={gaze} wave={talk} /></group></>;
}
export function AskScene({ area, open }: { area: RefObject<HTMLElement | null>; open: number }) { return <World area={area} fov={24}><Friend open={open} /></World>; }

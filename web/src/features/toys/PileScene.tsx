"use client";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Bodies, Body, Composite, Constraint, Engine, type Body as Solid } from "matter-js";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { LuShuffle } from "react-icons/lu";
import { Vector3, type Group } from "three";
import { Bubble } from "./Bubble";
import { follow, onPlane, Voice } from "./parts";
import { calm, kinds, type Icon, type Kind } from "./show";
import { Look, Studio, Tile, top, Toy } from "./toys";
import { World } from "./World";
import type { Dictionary } from "@/i18n/es";

/* La física va en dos dimensiones, a 100 puntos por unidad. El dibujo es 3D. */
const K = 100, FLOOR = 0.75, wide = 8.6;
type Thing = { id: string; w: number; h: number; x: number; y: number; tilt: number; kind?: Kind; icon?: Icon; scale: number };
const things: Thing[] = [
  { id: "tv", kind: "tv", w: 3.4, h: top("tv"), x: 0.62, y: 6.5, tilt: 0.12, scale: 1 }, { id: "pc", kind: "pc", w: 2.4, h: top("pc"), x: 0.24, y: 8, tilt: -0.2, scale: 1.05 },
  { id: "tablet", kind: "tablet", w: 1.4, h: top("tablet"), x: 0.43, y: 10, tilt: 0.3, scale: 1.15 }, { id: "phone", kind: "phone", w: 0.95, h: top("phone"), x: 0.86, y: 9.2, tilt: -0.4, scale: 1.15 },
  ...(["film", "code", "chat", "game", "notes", "chat", "code", "notes", "film", "game", "chat", "code"] as Icon[]).map((icon, i): Thing => ({ id: `${icon}${i}`, icon, w: 1.24, h: 0.94, x: [0.1, 0.35, 0.52, 0.75, 0.92, 0.66, 0.18, 0.46, 0.84, 0.05, 0.58, 0.3][i], y: 10 + i * 0.7, tilt: (i % 3) - 1, scale: 0.92 })),
];

type Physics = { engine: Engine; solids: Map<string, Solid>; width: number; grip: Constraint | null };
function Yard({ play, world, grabbed, setGrabbed, speaker, bubble, settled }: { play: boolean; world: RefObject<Physics | null>; grabbed: string | null; setGrabbed: (id: string | null) => void; speaker: Kind; bubble: RefObject<HTMLDivElement | null>; settled: boolean }) {
  const { size, camera, gl } = useThree(), height = Math.max(wide, 6.9 / (size.width / size.height)), width = height * (size.width / size.height), gaze = useRef(new Vector3(0, 4, 8)), nodes = useRef<Record<string, Group | null>>({}), held = useRef<Group>(null), rest = useRef(0);
  const mid = height * 0.5 - (width < height ? 0.9 : 0), far = height / 2 / Math.tan((25 * Math.PI) / 360);

  useEffect(() => {
    const engine = Engine.create({ gravity: { x: 0, y: -1, scale: 0.002 }, enableSleeping: false, positionIterations: 10, velocityIterations: 8 }), W = width * K, solid = { isStatic: true, friction: 0.8, restitution: 0.1 };
    const solids = new Map(things.map(({ id, w, h, x, y, tilt, scale }) => [id, Bodies.rectangle((x - 0.5) * (W - 300), y * K * (height > 11 ? 1.2 : 1), w * scale * K, h * scale * K, { angle: tilt, chamfer: { radius: 14 }, friction: 0.55, frictionAir: 0.008, restitution: 0.22 })]));
    Composite.add(engine.world, [Bodies.rectangle(0, FLOOR * K - 500, W * 4, 1000, solid), Bodies.rectangle(-W / 2 - 475, 2000, 1000, 8000, solid), Bodies.rectangle(W / 2 + 475, 2000, 1000, 8000, solid), ...solids.values()]);
    // Con movimiento reducido, el montón ya está hecho al llegar.
    if (calm()) for (let i = 0; i < 700; i++) Engine.update(engine, 1000 / 120);
    world.current = { engine, solids, width, grip: null };
    return () => { Engine.clear(engine); world.current = null; };
  }, [width, height, world]);

  useFrame((_, dt) => {
    camera.position.set(0, mid + 1.1, far); camera.lookAt(0, mid, 0);
    const now = world.current; if (!now || !play) return;
    rest.current = Math.min(rest.current + dt, 0.05);
    for (; rest.current >= 1 / 120; rest.current -= 1 / 120) {
      Engine.update(now.engine, 1000 / 120);
      for (const body of now.solids.values()) { const { x, y } = body.velocity, v = Math.hypot(x, y); if (v > 32) Body.setVelocity(body, { x: (x / v) * 32, y: (y / v) * 32 }); }
      // Los muñecos intentan ponerse de pie.
      for (const { id, kind } of things) if (kind) { const body = now.solids.get(id)!; if (body.speed < 6) Body.setAngularVelocity(body, body.angularVelocity - Math.sin(body.angle) * 0.0016); }
    }
    for (const { id } of things) { const body = now.solids.get(id)!, node = nodes.current[id]; if (node) { node.position.set(body.position.x / K, body.position.y / K, 0); node.rotation.z = body.angle; } }
    if (held.current && now.grip) held.current.position.set(now.grip.pointA.x / K, now.grip.pointA.y / K, 1);
  });

  const start = (id: string) => (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation(); const now = world.current; if (!now) return;
    const body = now.solids.get(id)!, at = onPlane(event.nativeEvent, 0.3, new Vector3(), camera, gl.domElement), from = [event.nativeEvent.clientX, event.nativeEvent.clientY]; let far2 = false;
    now.grip = Constraint.create({ pointA: { x: at.x * K, y: at.y * K }, bodyB: body, pointB: { x: at.x * K - body.position.x, y: at.y * K - body.position.y }, length: 0, stiffness: 0.06, damping: 0.12 });
    Composite.add(now.engine.world, now.grip); setGrabbed(id); document.body.style.cursor = "grabbing";
    follow((next) => { far2 ||= Math.hypot(next.clientX - from[0], next.clientY - from[1]) > 6; onPlane(next, 0.3, at, camera, gl.domElement); if (now.grip) now.grip.pointA = { x: at.x * K, y: Math.max(FLOOR * K, at.y * K) }; }, (scrolled) => {
      if (now.grip) Composite.remove(now.engine.world, now.grip); now.grip = null; document.body.style.cursor = "";
      if (!far2 && !scrolled) { Body.setVelocity(body, { x: 0, y: 9 }); Body.setAngularVelocity(body, -Math.sin(body.angle) * 0.09); }
      setGrabbed(null);
    }, true);
  };
  return (
    <>
      <Studio rim="#9fd0ff" at={[-4, 13, 12]} span={13} /><Look gaze={gaze} focus={grabbed ? held : undefined} /><group ref={held} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR, 0]} receiveShadow><planeGeometry args={[90, 9]} /><meshLambertMaterial color="#0b47c4" /></mesh>
      <mesh position={[0, 12, -3.2]} receiveShadow><planeGeometry args={[90, 40]} /><meshLambertMaterial color="#0835a0" /></mesh>
      {/* Esperan detrás de la pared: así la gráfica las prepara antes de que caigan. */}
      {things.map(({ id, kind, icon, h, scale }) => (
        <group key={id} ref={(node) => { nodes.current[id] = node; }} position={[0, 4, -9]} scale={scale} onPointerDown={start(id)} onPointerOver={() => { if (!grabbed) document.body.style.cursor = "grab"; }} onPointerOut={() => { if (!grabbed) document.body.style.cursor = ""; }}>
          {kind ? <group position={[0, -h / 2, 0]}><Toy kind={kind} mood={grabbed === kind || !settled ? "wow" : speaker === kind ? "happy" : "look"} gaze={gaze} turn={0.7} hands={false} />{speaker === kind && settled && <Voice node={bubble} y={h + 0.15} />}</group> : <Tile icon={icon!} />}
        </group>
      ))}
    </>
  );
}

export function PileScene({ area, t, play }: { play: boolean; area: RefObject<HTMLElement | null>; t: Dictionary["toys"]["pile"] }) {
  const bubble = useRef<HTMLDivElement>(null), world = useRef<Physics | null>(null), [grabbed, set] = useState<string | null>(null), [talk, setTalk] = useState<{ who: Kind; n: number }>({ who: "tablet", n: 1 }), [settled, setSettled] = useState(false);
  // Se prepara antes de llegar y cae al verse.
  useEffect(() => { if (!play) return; const timer = setTimeout(() => setSettled(true), 1500); return () => clearTimeout(timer); }, [play]);
  const setGrabbed = useMemo(() => (id: string | null) => { set(id); if (id && kinds.includes(id as Kind)) { setSettled(true); setTalk((now) => ({ who: id as Kind, n: now.n + 1 })); } }, []);
  const shake = () => { const now = world.current; if (now) for (const body of now.solids.values()) { Body.setVelocity(body, { x: (Math.random() - 0.5) * 14, y: 7 + Math.random() * 7 }); Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.16); } setTalk(({ who, n }) => ({ who: kinds[(kinds.indexOf(who) + 1) % 4], n: n + 1 })); };
  return (
    <>
      <World area={area} fov={25}><Yard play={play} world={world} grabbed={grabbed} setGrabbed={setGrabbed} speaker={talk.who} bubble={bubble} settled={settled} /></World>
      <div className={settled ? "" : "invisible"}><Bubble ref={bubble} text={t.voices[talk.who][talk.n % 2]} /></div>
      <button type="button" data-shake onClick={shake} className="press absolute right-[max(1.125rem,3.6vw)] bottom-[calc(clamp(1rem,3.4svh,2.25rem)+var(--barra))] z-10 flex min-h-12 items-center gap-2.5 rounded-full bg-black/35 px-5 text-[1.0625rem] font-semibold backdrop-blur-md hover:bg-black/55"><LuShuffle aria-hidden="true" />{t.shake}</button>
    </>
  );
}

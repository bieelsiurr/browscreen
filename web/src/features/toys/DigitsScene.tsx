"use client";
/* Igual que en toys.tsx, los objetos se mueven a mano en cada fotograma, fuera de React. */
/* eslint-disable react-hooks/immutability */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { CanvasTexture, CatmullRomCurve3, CurvePath, ExtrudeGeometry, LineCurve3, MathUtils, Shape, TubeGeometry, Vector3, type Curve, type Group, type Mesh, type PerspectiveCamera } from "three";
import { reflections } from "./reflect";
import { calm } from "./show";
import { Box, INK, NEON } from "./toys";
import { World } from "./World";

/** Sitio de cada número, en píxeles del lienzo: principio y final de su título, y la línea que pisa. */
export type Spot = { from: number; to: number; floor: number; seen: boolean };
type Act = { to: "from" | "to"; speed: number; hop?: number } | { wait: number; lean?: number; wave?: boolean; wow?: boolean; jump?: number; spin?: boolean };

const damp = MathUtils.damp, TALL = 3.3, R = 0.34, HIP = 0.62, G = 30;
const p = (x: number, y: number) => new Vector3(x, y, 0);
const ring = (x: number, y: number, r: number, a: number, b: number) => new CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => { const t = MathUtils.degToRad(a + ((b - a) * i) / 16); return p(x + Math.cos(t) * r, y + Math.sin(t) * r); }));
/* Cada cifra es un tubo grueso con las puntas y las esquinas redondas. La cara va en la parte de arriba. */
const digits: { path: Curve<Vector3>[]; joints: [number, number][]; face: [number, number]; wide: number; shoe: string }[] = [
  { path: [new LineCurve3(p(0.12, 0.3), p(0.12, 2.16)), new LineCurve3(p(0.12, 2.16), p(-0.5, 1.66))], joints: [[0.12, 0.3], [0.12, 2.16], [-0.5, 1.66]], face: [0.12, 2.08], wide: 0.5, shoe: "#ff6a4d" },
  { path: [ring(0, 1.6, 0.58, 168, -38), new LineCurve3(p(0.457, 1.243), p(-0.52, 0.3)), new LineCurve3(p(-0.52, 0.3), p(0.6, 0.3))], joints: [[-0.567, 1.72], [0.457, 1.243], [-0.52, 0.3], [0.6, 0.3]], face: [0, 2.16], wide: 0.86, shoe: "#ffc83d" },
  { path: [ring(0, 1.7, 0.5, 158, -90), ring(0, 0.76, 0.52, 90, -155)], joints: [[-0.464, 1.887], [0, 1.24], [-0.471, 0.54]], face: [0, 2.18], wide: 0.86, shoe: "#a78bff" },
];
const entrances: Act[][] = [
  // Con prisa: se pasa de largo, frena al final del título y vuelve corriendo.
  [{ to: "to", speed: 15 }, { wait: 0.5, lean: 0.34, wow: true }, { to: "from", speed: 10 }, { wait: 0.18, lean: -0.2 }],
  // Cae de arriba sobre su título, se repone y saluda.
  [{ wait: 1.05 }, { wait: 1.6, wave: true }],
  // Celebra: sale junto a su título, lo cruza a saltos y acaba con uno grande.
  [{ to: "from", speed: 7.5, hop: 6.5 }, { wait: 0.3 }, { wait: 1.1, jump: 12.5, spin: true, wave: true }],
];

const curve = (w: number, h: number) => new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return p(u * w, h * (u * u - 1)); })), 24, 0.032, 8);
const smile = curve(0.15, 0.08);
const grin = (() => { const s = new Shape(); s.moveTo(-0.17, 0); s.quadraticCurveTo(0, 0.03, 0.17, 0); s.bezierCurveTo(0.16, -0.2, -0.16, -0.2, -0.17, 0); return new ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.012, bevelSegments: 3 }); })();
let blot: CanvasTexture | undefined;
function shade() {
  if (blot) return blot;
  const c = document.createElement("canvas"), g = c.getContext("2d")!; c.width = c.height = 64;
  const fade = g.createRadialGradient(32, 32, 4, 32, 32, 32); fade.addColorStop(0, "rgba(0,0,0,1)"); fade.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = fade; g.fillRect(0, 0, 64, 64);
  return (blot = new CanvasTexture(c));
}
const up = new Vector3(0, 1, 0), arm = new Vector3();

function Digit({ i, spots, order }: { i: number; spots: RefObject<Spot[]>; order: RefObject<number[]> }) {
  const d = digits[i], still = useMemo(() => calm(), []);
  const root = useRef<Group>(null), turn = useRef<Group>(null), body = useRef<Group>(null), face = useRef<Group>(null), eyes = useRef<Group>(null), whites = useRef<Group>(null), happy = useRef<Mesh>(null), quiet = useRef<Mesh>(null), wow = useRef<Mesh>(null), dark = useRef<Mesh>(null);
  const legs = useRef<(Group | null)[]>([]), hands = useRef<(Mesh | null)[]>([]), arms = useRef<(Mesh | null)[]>([]);
  const tubes = useMemo(() => d.path.map((path) => { const line = new CurvePath<Vector3>(); line.add(path); return new TubeGeometry(line, 40, R, 22); }), [d]);
  useEffect(() => () => tubes.forEach((tube) => tube.dispose()), [tubes]);
  const me = useRef({ on: false, wait: 0, acts: [] as Act[], began: true, x: 0, y: 0, v: 0, step: 0, flat: 0, lean: 0, spin: 0, wave: 0, grow: 1 });

  useFrame(({ clock, size, pointer }, frame) => {
    const dt = Math.min(frame, 0.05), m = me.current, spot = spots.current[i], node = root.current!; if (!spot) return;
    const k = unit(size.width), world = (px: number) => (px - size.width / 2) / k, home = world(spot.from) + 0.9, end = Math.max(home + 1.5, world(spot.to) - 0.7), t = clock.elapsedTime + i * 1.7;
    if (!m.on) {
      node.visible = false;
      // En la misma fila entran por turnos. En el móvil, cada uno cuando se llega a su paso.
      const before = spots.current[i - 1], row = before && Math.abs(before.floor - spot.floor) < 4;
      if (!spot.seen || (row && !order.current[i - 1]) || (row && !still && t - i * 1.7 - order.current[i - 1] < 0.9)) return;
      m.on = true; order.current[i] = clock.elapsedTime; node.visible = true;
      m.x = still || i === 1 ? home : i === 2 ? end + 2.6 : -size.width / 2 / k - 1.5; if (i === 1 && !still) m.y = 9.5; m.grow = still || !i ? 1 : 0; m.acts = still ? [] : [...entrances[i]];
    }
    const act = m.acts[0]; let go = 0, speed = 0, lean = 0, open = false, lift = m.wave > 0;
    m.wave = Math.max(0, m.wave - dt);
    if (act && "to" in act) {
      const left = (act.to === "from" ? home : end) - m.x; go = Math.sign(left); speed = act.speed;
      if (act.hop && m.y === 0) m.v = act.hop;
      if (Math.abs(left) <= speed * dt) { m.x += left; m.acts.shift(); m.began = true; } else m.x += go * speed * dt;
      lean = -0.06 - speed * 0.012;
    } else if (act) {
      if (m.began) { m.began = false; m.wait = act.wait; if (act.jump) m.v = act.jump; if (act.spin) m.spin = Math.PI * 2; }
      lean = act.lean ?? 0; open = Boolean(act.wow); lift ||= Boolean(act.wave); m.wait -= dt;
      if (m.wait <= 0) { m.acts.shift(); m.began = true; }
    } else m.x = damp(m.x, home, 8, dt);
    if (m.v || m.y) { m.v -= G * dt; m.y += m.v * dt; if (m.y <= 0) { m.flat = Math.min(0.32, -m.v * 0.016); m.y = 0; m.v = 0; } }
    m.flat = damp(m.flat, 0, 11, dt); m.grow = damp(m.grow, 1, 14, dt); node.scale.setScalar(Math.max(0.001, m.grow)); m.spin = damp(m.spin, 0, 5.5, dt); m.step += speed * dt * 1.75;

    node.position.set(m.x, -(spot.floor - size.height / 2) / k + m.y, 0);
    // Mira al ratón o al dedo. Mientras corre, hacia donde va.
    const gx = pointer.x * (size.width / 2 / k) - node.position.x, gy = pointer.y * (size.height / 2 / k) - node.position.y - 2.6, used = !still && Boolean(pointer.x || pointer.y);
    const yaw = go ? go * 0.7 : used ? MathUtils.clamp(gx / 7, -0.8, 0.8) : still ? 0 : Math.sin(t * 0.6) * 0.35, pitch = go ? 0 : used ? MathUtils.clamp(gy / 7, -0.7, 0.7) : 0;
    turn.current!.rotation.y = damp(turn.current!.rotation.y, go ? go * 0.85 : yaw * 0.45 - 0.1, 10, dt);
    m.lean = damp(m.lean, lean * (go || Math.sign(turn.current!.rotation.y) || 1), 13, dt);
    const b = body.current!, breath = still ? 0 : Math.sin(t * 2.2) * 0.01, stretch = MathUtils.clamp(Math.abs(m.v) * 0.008, 0, 0.09) - m.flat + breath;
    node.rotation.z = m.lean; b.parent!.rotation.y = m.spin;
    b.scale.set(1 - stretch * 0.7, 1 + stretch, 1 - stretch * 0.7);
    b.position.y = HIP - 0.12 + (go && !m.y ? Math.abs(Math.sin(m.step)) * 0.09 : 0) - m.flat * 0.5;
    face.current!.position.x = damp(face.current!.position.x, d.face[0] + yaw * 0.1, 9, dt); face.current!.position.y = damp(face.current!.position.y, d.face[1] + pitch * 0.07, 9, dt);
    whites.current!.position.x = damp(whites.current!.position.x, yaw * 0.045, 12, dt); whites.current!.position.y = damp(whites.current!.position.y, pitch * 0.045, 12, dt);
    const cycle = t % 4.6, blink = !still && cycle < 0.16 ? Math.abs(cycle / 0.08 - 1) : 1; open ||= m.y > 0.5;
    eyes.current!.scale.set(open ? 1.12 : 1, Math.max(0.02, blink * (open ? 1.15 : 1)), 1);
    wow.current!.visible = open && !lift; happy.current!.visible = !wow.current!.visible && (lift || !go); quiet.current!.visible = !wow.current!.visible && !happy.current!.visible;

    const air = m.y > 0.15, swing = go && !air ? Math.sin(m.step) * (speed > 8 ? 0.95 : 0.6) : 0;
    legs.current.forEach((leg, n) => { if (leg) { const side = n ? 1 : -1; leg.rotation.x = damp(leg.rotation.x, air ? (side * 0.25 + 0.35) : side * swing + (act && "lean" in act && act.wow ? -0.5 : 0), 22, dt); leg.position.y = HIP - m.flat * 0.4; } });
    hands.current.forEach((hand, n) => {
      const side = n ? 1 : -1, raised = air || (lift && n === 1), limb = arms.current[n]; if (!hand || !limb) return;
      const inner = i === 2 && !n, shoulder = inner ? 0.2 : d.wide - 0.12, y = inner ? 1.26 : 1.42; // El 3 está abierto por la izquierda: ese brazo sale del centro.
      hand.position.x = damp(hand.position.x, side * (d.wide + (raised ? 0.42 : 0.24)) + (raised && lift && !still ? Math.sin(t * 11) * 0.13 : 0), 14, dt);
      hand.position.y = damp(hand.position.y, raised ? 2.35 : go ? 1.12 : 0.86 + (still ? 0 : Math.sin(t * 2 + side) * 0.03), 14, dt);
      hand.position.z = damp(hand.position.z, go && !air ? -side * swing * 0.75 : 0.14, 18, dt);
      arm.set(hand.position.x - side * shoulder, hand.position.y - y, hand.position.z);
      const long = arm.length(); limb.scale.y = long; limb.position.set(side * shoulder + arm.x / 2, y + arm.y / 2, arm.z / 2); limb.quaternion.setFromUnitVectors(up, arm.normalize());
    });
    dark.current!.position.set(0, -m.y + 0.02, -0.7); const low = 1 / (1 + m.y * 0.6); dark.current!.scale.set(2.5 * low, 0.42 * low, 1);
  });

  const press = () => { const m = me.current; if (still || !m.on || m.y || m.acts.length) return; m.v = 11; m.wave = 1; if (i === 2) m.spin = Math.PI * 2; };
  const skin = <meshPhysicalMaterial color={NEON} emissive={NEON} emissiveIntensity={0.3} roughness={0.28} clearcoat={0.9} clearcoatRoughness={0.2} />, ink = <meshPhysicalMaterial color={INK} roughness={0.35} clearcoat={0.6} />, white = <meshPhysicalMaterial color="#f3fff9" roughness={0.3} clearcoat={0.8} />;
  return (
    <group ref={root} visible={false}>
      <mesh ref={dark}><planeGeometry /><meshBasicMaterial map={shade()} transparent opacity={0.5} depthWrite={false} /></mesh>
      <group ref={turn} onClick={(event) => { event.stopPropagation(); press(); }} onPointerOver={() => { if (!still) document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}><group>
        {/* Zona para pulsar: los huecos de la cifra también cuentan. */}
        <mesh position={[0, 1.6, 0]}><planeGeometry args={[2.2, 3.4]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        {[-1, 1].map((side, n) => <group key={side} ref={(leg) => { legs.current[n] = leg; }} position={[side * 0.27, HIP, 0]}><mesh position={[0, -0.24, 0]}><capsuleGeometry args={[0.085, 0.4, 6, 14]} />{white}</mesh><Box size={[0.36, 0.22, 0.54]} r={0.1} color={d.shoe} position={[side * 0.03, -0.51, 0.08]} /></group>)}
        <group ref={body}>
          <group scale={[1, 1, 0.86]}>{tubes.map((tube, n) => <mesh key={n} geometry={tube}>{skin}</mesh>)}{d.joints.map(([x, y]) => <mesh key={`${x}${y}`} position={[x, y, 0]}><sphereGeometry args={[R, 28, 20]} />{skin}</mesh>)}</group>
          <group ref={face} position={[...d.face, R * 0.86]} scale={1.24}>
            <group ref={eyes} position={[0, 0.08, 0]}>{[-1, 1].map((side) => <mesh key={side} position={[side * 0.17, 0, -0.02]} scale={[1, 1, 0.42]}><sphereGeometry args={[0.145, 28, 18]} />{ink}</mesh>)}<group ref={whites}>{[-1, 1].map((side) => <mesh key={side} position={[side * 0.17, 0, 0.012]} scale={[1, 1, 0.42]}><sphereGeometry args={[0.1, 28, 18]} /><meshPhysicalMaterial color="#fff" emissive="#fff" emissiveIntensity={0.35} roughness={0.15} clearcoat={1} /></mesh>)}</group></group>
            <mesh ref={quiet} geometry={smile} position={[0, -0.1, 0]}>{ink}</mesh><mesh ref={happy} geometry={grin} position={[0, -0.1, -0.02]}>{ink}</mesh><mesh ref={wow} position={[0, -0.17, 0]} scale={[0.85, 1, 0.4]} visible={false}><sphereGeometry args={[0.08, 20, 14]} />{ink}</mesh>
          </group>
          {[0, 1].map((n) => <group key={n}><mesh ref={(hand) => { hands.current[n] = hand; }} position={[(n ? 1 : -1) * (d.wide + 0.24), 0.86, 0.14]}><sphereGeometry args={[0.165, 22, 16]} />{white}</mesh><mesh ref={(limb) => { arms.current[n] = limb; }}><cylinderGeometry args={[0.07, 0.07, 1, 12]} />{white}</mesh></group>)}
        </group>
      </group></group>
    </group>
  );
}

/** Píxeles por unidad: el muñeco mide unos 70 px en el PC y algo menos en el móvil. */
const unit = (width: number) => (width < 768 ? 64 : 70) / TALL;

function Lights() {
  const { gl, scene, camera, size } = useThree();
  useLayoutEffect(() => { gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; scene.environment = reflections(); scene.environmentIntensity = 0.32; return () => { scene.environment = null; }; }, [gl, scene]);
  // Lente muy larga: los tres se ven de frente aunque en el móvil estén uno debajo de otro.
  useLayoutEffect(() => {
    const lens = camera as PerspectiveCamera, far = size.height / unit(size.width) / 2 / Math.tan(MathUtils.degToRad(lens.fov / 2));
    lens.position.set(0, 0, far); lens.near = far * 0.8; lens.far = far * 1.2; lens.lookAt(0, 0, 0); lens.updateProjectionMatrix();
  }, [camera, size]);
  return <><directionalLight position={[5, 9, 10]} intensity={1.9} color="#fff8ee" /><directionalLight position={[-7, 5, -4]} intensity={1.8} color="#c9b6ff" /></>;
}

export function DigitsScene({ area, spots }: { area: RefObject<HTMLElement | null>; spots: RefObject<Spot[]> }) {
  const order = useRef<number[]>([]);
  return <World area={area} fov={8} mobileDpr={1}><Lights />
    {/* World espera a que algo se dibuje, y al principio los tres están fuera. */}
    <mesh><planeGeometry args={[0.01, 0.01]} /><meshBasicMaterial transparent opacity={0} /></mesh>
    {digits.map((_, i) => <Digit key={i} i={i} spots={spots} order={order} />)}
  </World>;
}

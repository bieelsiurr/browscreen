import { useCallback, useEffect, useRef, useState } from "react";

export type Kind = "pc" | "tv" | "tablet" | "phone";
export type Mood = "sleep" | "look" | "happy" | "wow";
export type Icon = "film" | "code" | "chat" | "game" | "notes" | "slides";
export const kinds = ["pc", "tv", "tablet", "phone"] as const satisfies readonly Kind[];
/** Lo que lleva la ventana cuando nadie elige otra cosa. */
export const icons: Record<Kind, Icon> = { pc: "code", tv: "film", tablet: "notes", phone: "chat" };
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

type State = { at: Kind; icon: Icon; awake: Kind[]; turn: number; held: boolean };
/** Quién tiene la ventana, quién está despierto y quién habla. Con `loop`, la función sigue sola hasta que alguien toca. */
export function useShow(first: Kind, loop?: Kind[]) {
  const [state, set] = useState<State>({ at: first, icon: icons[first], awake: [first], turn: 0, held: false });
  const touched = useRef(false);
  const give = useCallback((to: Kind, icon: Icon = icons[to]) => set((now) => ({ at: to, icon, awake: now.awake.includes(to) ? now.awake : [...now.awake, to], turn: now.turn + 1, held: false })), []);
  const send = useCallback((to: Kind) => { touched.current = true; give(to); }, [give]);
  const hold = useCallback(() => { touched.current = true; set((now) => ({ ...now, held: true })); }, []);
  useEffect(() => {
    if (!loop || calm()) return;
    let i = 0; const timer = setInterval(() => { if (!touched.current && !document.hidden && scrollY < innerHeight / 2) give(loop[i++ % loop.length]); }, 5400);
    return () => clearInterval(timer);
  }, [loop, give]);
  const mood = (kind: Kind): Mood => (!state.awake.includes(kind) ? "sleep" : state.held ? "wow" : state.at === kind ? "happy" : "look");
  return { ...state, mood, give, send, hold };
}
export type Show = ReturnType<typeof useShow>;

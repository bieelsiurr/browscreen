"use client";
import { motion } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LuCheck, LuFolderOpen, LuRotateCcw } from "react-icons/lu";
import { track } from "@/components/PageView";
import { buttonClass } from "@/components/ui/Button";
import type { Dictionary } from "@/i18n/es";

type Stage = "file" | "warning" | "more" | "setup" | "copying" | "done";
const start: Stage[] = ["file", "warning", "setup"], order: Record<Stage, number> = { file: 0, warning: 1, more: 1, setup: 2, copying: 2, done: 3 };
const win = "press inline-flex min-h-11 items-center justify-center px-5 font-semibold";

/** Ventana de Windows inventada. No imita su marca: solo el sitio de cada botón. */
function Frame({ title, foot, children }: { title: string; foot?: ReactNode; children: ReactNode }) {
  return (
    <div className="w-full max-w-md overflow-hidden rounded-xl bg-[#1d2322] shadow-2xl shadow-black/40">
      <p className="flex items-center gap-2.5 bg-white/8 px-4 py-2.5 text-sm font-semibold"><Image src="/brand/marca.svg" alt="" width={20} height={20} />{title}</p>
      <div className="p-5">{children}</div>
      {foot && <div className="flex justify-end gap-2 bg-black/20 px-5 py-3">{foot}</div>}
    </div>
  );
}

/** Instalación de ensayo: se pulsa igual que en Windows, pero no descarga ni instala nada. */
export function Install({ t, file }: { t: Dictionary["install"]; file: string }) {
  const [stage, setStage] = useState<Stage>("file");
  const box = useRef<HTMLDivElement>(null), byHand = useRef(false), at = order[stage];
  /** El teclado sigue en el botón siguiente cuando desaparece el que se ha pulsado. */
  const go = (next: Stage) => { byHand.current = true; setStage(next); };
  useEffect(() => {
    if (byHand.current) (box.current?.querySelector<HTMLElement>(`[data-stage="${stage}"] [data-next]`) ?? box.current)?.focus({ preventScroll: true });
    if (stage === "warning" && byHand.current) track({ type: "action", name: "ensayo-empezado" });
    if (stage === "done") track({ type: "action", name: "ensayo-terminado" });
    if (stage !== "copying") return;
    const timer = setTimeout(() => setStage("done"), 1600);
    return () => clearTimeout(timer);
  }, [stage]);

  const panes: Record<Stage, ReactNode> = {
    file: <Frame title={t.downloads}><div className="flex items-center gap-4 rounded-lg bg-white/6 p-4"><LuFolderOpen aria-hidden="true" className="size-8 shrink-0 text-neon" /><div className="min-w-0"><p className="font-semibold break-all">{file}</p><button data-next type="button" onClick={() => go("warning")} className="enlace mt-1 min-h-11 font-semibold text-neon underline underline-offset-4">{t.open}</button></div></div></Frame>,
    warning: <Warning t={t} foot={<button type="button" onClick={() => go("file")} className={`${win} border-2 border-white`}>{t.dont}</button>}><button data-next type="button" onClick={() => go("more")} className="press mt-2 min-h-11 font-semibold underline underline-offset-4">{t.more}</button></Warning>,
    more: <Warning t={t} foot={<><button data-next type="button" onClick={() => go("setup")} className={`${win} bg-white text-[#003e73]`}>{t.run}</button><button type="button" onClick={() => go("file")} className={`${win} border-2 border-white`}>{t.dont}</button></>}><p className="mt-4 break-all">{t.app} {file}<br />{t.publisher}</p></Warning>,
    setup: <Frame title={t.setup} foot={<button data-next type="button" onClick={() => go("copying")} className={`${win} rounded-md bg-neon text-tinta`}>{t.install}</button>}><h3 className="text-2xl">Browscreen</h3><p className="mt-2 text-suave">{t.setupText}</p></Frame>,
    copying: <Frame title={t.setup}><p className="font-semibold">{t.copying}</p><div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10"><motion.div className="h-full origin-left bg-neon" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.4, ease: "easeInOut" }} /></div></Frame>,
    done: <div className="text-center"><Image src="/brand/marca.svg" alt="" width={112} height={112} className="mx-auto" /><h3 className="mt-5 text-3xl">{t.done}</h3><p className="mt-2 text-lg text-white/90">{t.doneText}</p><button data-next type="button" onClick={() => go("file")} className={buttonClass("dark", "mt-6")}><LuRotateCcw aria-hidden="true" />{t.again}</button></div>,
  };

  return (
    <div className="grid items-center gap-x-[clamp(2.5rem,5vw,7rem)] gap-y-8 lg:grid-cols-[5fr_7fr]">
      <ol className="grid gap-2">
        {t.steps.map(([title, text], index) => (
          <li key={title}>
            <button type="button" aria-current={at === index ? "step" : undefined} onClick={() => { byHand.current = false; setStage(start[index]); }} className={`press flex w-full gap-4 rounded-3xl p-5 text-left ${at === index ? "bg-white/10" : "hover:bg-white/5"}`}>
              <span aria-hidden="true" className="w-6 shrink-0 text-3xl leading-none font-semibold text-neon">{at > index ? <LuCheck className="size-7" /> : index + 1}</span>
              <span><span className="block text-xl leading-tight font-semibold">{title}</span><span className="mt-1.5 block text-lg text-suave">{text}</span></span>
            </button>
          </li>
        ))}
      </ol>
      <div ref={box} tabIndex={-1} role="group" aria-label={t.label} className="grid min-h-[27rem] place-items-center rounded-[2rem] bg-[#0a6a4e] p-[clamp(1rem,3vw,3rem)] outline-none">
        <motion.div key={stage} data-stage={stage} className="flex w-full justify-center" initial={stage === "file" ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>{panes[stage]}</motion.div>
      </div>
    </div>
  );
}

function Warning({ t, foot, children }: { t: Dictionary["install"]; foot: ReactNode; children: ReactNode }) {
  return <div className="flex min-h-80 w-full max-w-md flex-col bg-[#0059a5] p-6 shadow-2xl shadow-black/40"><h3 className="text-2xl">{t.warning}</h3><p className="mt-3">{t.warningText}</p><div>{children}</div><div className="mt-auto flex flex-wrap justify-end gap-2 pt-6">{foot}</div></div>;
}

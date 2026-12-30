"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";

type Props = { open: boolean; close: () => void; title: string; text?: string; children: ReactNode };
/** Ventana de confirmación. Se cierra con Escape o pulsando fuera, y devuelve el foco. */
export function Dialog({ open, ...props }: Props) { return <AnimatePresence>{open && <Window {...props} />}</AnimatePresence>; }

function Window({ close, title, text, children }: Omit<Props, "open">) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const before = document.activeElement as HTMLElement | null; box.current?.showModal(); return () => before?.focus({ preventScroll: true }); }, []);
  return (
    <motion.dialog ref={box} aria-labelledby="dialogo" onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (event.target === event.currentTarget) close(); }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
      className="fixed inset-0 m-0 grid size-full max-h-none max-w-none place-items-center bg-black/65 p-5 text-white backdrop:bg-transparent">
      <motion.div initial={{ y: 14 }} animate={{ y: 0 }} exit={{ y: 8 }} transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }} className="w-full max-w-[26rem] rounded-[1.75rem] border border-white/10 bg-panel p-7 text-center">
        <h2 id="dialogo" className="text-2xl">{title}</h2>{text && <p className="mt-2.5 text-gris">{text}</p>}
        <div className="mt-7 grid grid-cols-2 gap-2.5">{children}</div>
      </motion.div>
    </motion.dialog>
  );
}

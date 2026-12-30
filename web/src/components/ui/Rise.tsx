"use client";
import { motion } from "motion/react";
import type { ReactNode } from "react";

/** Entrada suave. No oculta el contenido, así que se lee también sin JavaScript. */
export function Rise({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div className={className} initial={{ y: 28 }} whileInView={{ y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.5, delay, ease: [0.3, 0, 0.2, 1] }}>
      {children}
    </motion.div>
  );
}

/** Puntos en los que se detiene el scroll dentro de una sección fija. El primero es la propia sección. */
export const Stops = ({ count }: { count: number }) => Array.from({ length: count - 1 }, (_, i) => <span key={i} data-parada aria-hidden="true" className="pointer-events-none absolute inset-x-0 hidden h-svh snap-start tall:block" style={{ top: `${(i + 1) * 60}svh` }} />);

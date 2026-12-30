/** Fondo de las páginas privadas: franja verde lisa con dos caras del logo asomando. En las páginas estrechas, como entrar, ocupa toda la pantalla. */
export function Faces() {
  const face = "absolute w-[clamp(8.5rem,21vw,21rem)]";
  return (
    <div aria-hidden="true" data-caras className="absolute inset-x-0 top-0 -z-10 h-[24rem] overflow-hidden [[data-carbon]:has([data-estrecha])_&]:h-full bg-[#0d4636] text-[#15604b]">
      <Face className={`${face} -bottom-10 max-sm:bottom-24 left-[clamp(-4rem,calc(12vw-7rem),5rem)] -rotate-8`} />
      <Face className={`${face} -bottom-6 max-sm:bottom-28 right-[clamp(-4rem,calc(12vw-7rem),5rem)] rotate-9`} />
    </div>
  );
}
const Face = ({ className }: { className: string }) => (
  <svg viewBox="0 0 210 160" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" className={className}><rect x="5" y="5" width="200" height="150" rx="30" /><path d="M67 63v14M143 63v14M71 103q34 26 68 0" /></svg>
);

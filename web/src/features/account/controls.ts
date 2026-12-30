/** Controles de las páginas privadas, como los de la aplicación. */
const looks = { main: "bg-neon text-tinta hover:bg-white", soft: "bg-white/8 text-white hover:bg-white/15", danger: "bg-[#4a1710] text-[#ffcec8] hover:bg-[#61201a]" };
export const control = (look: keyof typeof looks = "soft", className = "") => `press inline-flex min-h-13 items-center justify-center gap-2 rounded-full px-6 font-semibold disabled:opacity-60 ${looks[look]} ${className}`;
export const field = "campo";

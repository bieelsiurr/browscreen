"use client";
import { useParams } from "next/navigation";
import { ButtonLink } from "@/components/ui/Button";
import { Band } from "@/features/toys/Band";

const text = {
  es: { title: "Esta pantalla está apagada", text: "La página no existe o ha cambiado de sitio.", back: "Volver al inicio", line: "Zzz… ¿Ya es de día?" },
  en: { title: "This screen is off", text: "The page does not exist or has moved.", back: "Back to home", line: "Zzz… Is it morning?" },
};
export default function NotFound() {
  const locale = useParams().locale === "en" ? "en" : "es", t = text[locale];
  return <div className="flex min-h-[80svh] flex-col justify-center bg-[#3b1c9c]"><Band color="#3b1c9c" guest={{ kind: "tv", line: t.line, asleep: true }}><h1 className="titular">{t.title}</h1><p className="mt-4 mb-8 text-xl text-white/90">{t.text}</p><ButtonLink href={`/${locale}`}>{t.back}</ButtonLink></Band></div>;
}

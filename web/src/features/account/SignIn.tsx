"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { LuArrowRight, LuMailCheck } from "react-icons/lu";
import type { Dictionary } from "@/i18n/es";
import { localLink } from "./actions";
import { control, field } from "./controls";

export function SignIn({ t, back }: { t: Dictionary["login"]; back: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState(""), [link, setLink] = useState<string | null>(null);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email")).trim();
    setState("sending"); setError("");
    try {
      const response = await fetch("/api/auth/sign-in/magic-link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, callbackURL: back }) });
      if (!response.ok) { setError(response.status === 429 ? t.limit : t.failed); setState("idle"); return; }
      setLink(await localLink(email)); setState("sent");
    } catch { setError(t.failed); setState("idle"); }
  }
  const fade = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0 }, transition: { duration: 0.25 } };
  return (
    <div aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        {state === "sent" ? (
          <motion.div key="sent" {...fade} className="text-center">
            <LuMailCheck aria-hidden="true" className="mx-auto mb-3 size-9 text-neon" />
            <h2 className="text-2xl">{t.sentTitle}</h2>
            <p className="mt-2 text-gris">{t.sent}</p>
            <div className="mt-6 grid gap-2">
              {link && <a href={link} className={control("main")}>{t.openLink}<LuArrowRight aria-hidden="true" /></a>}
              <button type="button" onClick={() => setState("idle")} className={control()}>{t.other}</button>
            </div>
          </motion.div>
        ) : (
          <motion.form key="form" {...fade} onSubmit={send}>
            <label htmlFor="email" className="mb-2 block font-semibold">{t.email}</label>
            <input id="email" name="email" type="email" required maxLength={200} autoComplete="email" placeholder={t.placeholder} aria-describedby="email-error" className={field} />
            <p id="email-error" role="alert" className="my-2 min-h-6 text-[#ffcec8]">{error}</p>
            <button disabled={state === "sending"} className={control("main", "w-full")}>{state === "sending" ? t.sending : t.send}</button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { LuArrowRight, LuMail } from "react-icons/lu";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/es";
import { askEmail, confirmEmail } from "./actions";
import { control, field } from "./controls";
import { Row } from "./Frame";
import { href } from "@/i18n/languagePath";

const fade = { initial: { opacity: 0, height: 0 }, animate: { opacity: 1, height: "auto" }, exit: { opacity: 0, height: 0 }, transition: { duration: 0.24 } };
type Texts = { t: Dictionary["email"]; locale: Locale };

/** El correo de la cuenta y su cambio. Primero se confirma desde el correo actual y después desde el nuevo. */
export function EmailChange({ t, locale, email, admin, cancel, openLink }: Texts & { email: string; admin: boolean; cancel: string; openLink: string }) {
  const [view, setView] = useState<"rest" | "form" | "sent">("rest"), [error, setError] = useState(""), [busy, setBusy] = useState(false), [link, setLink] = useState<string | null>(null);
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const to = String(new FormData(event.currentTarget).get("email")); setBusy(true); setError("");
    try { const answer = await askEmail(to, locale); if (answer.result === "sent") { setLink(answer.link ?? null); setView("sent"); } else setError(t.errors[answer.result]); } catch { setError(t.errors.failed); }
    setBusy(false);
  }
  return (
    <div className="border-t border-white/8 pt-4">
      <Row icon={<LuMail />} title={<span className="break-all">{email}</span>}>{view === "rest" && <button type="button" onClick={() => setView("form")} className={control()}>{t.change}</button>}</Row>
      <AnimatePresence initial={false} mode="wait">
        {view === "form" && (
          <motion.form key="form" {...fade} onSubmit={send} className="-mx-1 overflow-hidden px-1 pb-1">
            <label htmlFor="new-email" className="mt-5 mb-2 block font-semibold">{t.label}</label>
            <div className="flex flex-wrap gap-3"><input id="new-email" name="email" type="email" required autoFocus maxLength={200} autoComplete="email" aria-describedby="new-email-note new-email-error" className={`${field} min-w-0 flex-1 basis-60`} /><button disabled={busy} className={control("main")}>{t.send}</button><button type="button" onClick={() => { setView("rest"); setError(""); }} className={control()}>{cancel}</button></div>
            <p id="new-email-note" className="mt-3 text-[0.9375rem] text-gris">{t.note}{admin && <strong className="mt-1 block font-semibold text-[#ffcec8]">{t.adminNote}</strong>}</p>
            <p id="new-email-error" role="alert" className="text-[#ffcec8]">{error && <span className="mt-2 block">{error}</span>}</p>
          </motion.form>
        )}
        {view === "sent" && <motion.div key="sent" {...fade} role="status" className="overflow-hidden"><div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-abeto px-5 py-3.5 font-semibold text-menta"><span className="min-w-0 break-words">{t.sent.replace("{from}", email)}</span>{link && <a href={link} className={control("main")}>{openLink}<LuArrowRight aria-hidden="true" /></a>}</div></motion.div>}
      </AnimatePresence>
    </div>
  );
}

/** Botón de los enlaces del correo. Un antivirus que abra la página no cambia nada. */
export function EmailConfirm({ t, locale, token, button, openLink }: Texts & { token: string; button: string; openLink: string }) {
  const [answer, setAnswer] = useState<Awaited<ReturnType<typeof confirmEmail>> | null>(null), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  if (answer) {
    const [title, text] = { next: [t.nextTitle, t.next], done: [t.doneTitle, t.done], taken: [t.takenTitle, t.taken], expired: [t.expiredTitle, t.expired] }[answer.result];
    return <div role="status" className="text-center"><h2 className="text-2xl">{title}</h2><p className="mt-2 mb-6 text-gris">{text}</p>{answer.result === "next" ? answer.link && <a href={answer.link} className={control("main", "w-full")}>{openLink}<LuArrowRight aria-hidden="true" /></a> : <a href={href(locale, `/cuenta`)} className={control("main", "w-full")}>{t.back}</a>}</div>;
  }
  const go = async () => { setBusy(true); setFailed(false); try { setAnswer(await confirmEmail(token, locale)); } catch { setFailed(true); } setBusy(false); };
  return <><button type="button" disabled={busy} onClick={go} className={control("main", "w-full")}>{button}</button><p role="alert" className="text-center text-[#ffcec8]">{failed && <span className="mt-3 block">{t.errors.failed}</span>}</p></>;
}

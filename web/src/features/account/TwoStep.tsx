"use client";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { LuCopy, LuDownload, LuShieldCheck } from "react-icons/lu";
import type { Dictionary } from "@/i18n/es";
import { confirmTwoFactor, renewBackupCodes, startTwoFactor, stopTwoFactor } from "./actions";
import { control, field } from "./controls";

type Setup = NonNullable<Awaited<ReturnType<typeof startTwoFactor>>>;
type View = { name: "rest" } | { name: "setup"; setup: Setup } | { name: "ask"; what: "stop" | "renew" } | { name: "codes"; codes: string[] };

/** Activa, renueva o quita la verificación en dos pasos. */
export function TwoStep({ t, on }: { t: Dictionary["twoStep"]; on: boolean }) {
  const router = useRouter();
  const [view, setView] = useState<View>({ name: "rest" }), [busy, setBusy] = useState(false), [error, setError] = useState(""), [copied, setCopied] = useState(false);
  const go = (next: View) => { setView(next); setError(""); setCopied(false); };
  async function run(work: () => Promise<void>) { setBusy(true); setError(""); try { await work(); } catch { setError(t.errors.failed); } setBusy(false); }

  const start = () => run(async () => { const setup = await startTwoFactor(); if (setup) go({ name: "setup", setup }); else router.refresh(); });
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code"));
    void run(async () => {
      if (view.name === "setup") { const result = await confirmTwoFactor(code); if (result !== "ok") return setError(t.errors[result]); go({ name: "codes", codes: view.setup.codes }); }
      else if (view.name === "ask" && view.what === "renew") { const { result, codes } = await renewBackupCodes(code); if (result !== "ok" || !codes) return setError(t.errors[result === "ok" ? "failed" : result]); go({ name: "codes", codes }); }
      else { const result = await stopTwoFactor(code); if (result !== "ok") return setError(t.errors[result]); go({ name: "rest" }); }
      router.refresh();
    });
  }
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => setCopied(true), () => setError(t.copyFailed));
  const save = (codes: string[]) => { const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([`Browscreen\n\n${codes.join("\n")}\n`], { type: "text/plain" })); link.download = "browscreen-codigos.txt"; link.click(); URL.revokeObjectURL(link.href); };

  const codeField = (label: string, button: string, danger = false, numeric = false) => (
    <form onSubmit={send} className="flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1 basis-48"><label htmlFor="step-code" className="mb-2 block font-semibold">{label}</label><input id="step-code" name="code" required autoComplete="one-time-code" inputMode={numeric ? "numeric" : "text"} maxLength={11} placeholder="123 456" aria-describedby="step-error" className={field} /></div>
      <button disabled={busy} className={control(danger ? "danger" : "main")}>{button}</button>
      <button type="button" onClick={() => go({ name: "rest" })} className={control()}>{t.cancel}</button>
    </form>
  );
  const fade = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0 }, transition: { duration: 0.2 } };
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={view.name} {...fade}>
        {view.name === "rest" && (on
          ? <div className="flex flex-wrap gap-3"><button type="button" onClick={() => go({ name: "ask", what: "renew" })} className={control()}>{t.renew}</button><button type="button" onClick={() => go({ name: "ask", what: "stop" })} className={control("danger")}>{t.stop}</button></div>
          : <button type="button" disabled={busy} onClick={start} className={control("main")}><LuShieldCheck aria-hidden="true" />{t.start}</button>)}
        {view.name === "setup" && (
          <div className="grid items-start gap-6 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <div role="img" aria-label={t.qr} className="w-48 overflow-hidden rounded-2xl bg-white [&>svg]:block [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: view.setup.qr }} />
            <div className="min-w-0">
              <p>{t.scan}</p>
              <p className="mt-3 text-[0.9375rem] text-gris">{t.manual}</p>
              <div className="mt-1 mb-5 flex items-center gap-2"><code data-key className="min-w-0 flex-1 rounded-xl bg-black/25 px-3 py-2 text-sm break-all">{view.setup.key}</code><button type="button" onClick={() => copy(view.setup.key)} aria-label={t.copyKey} title={t.copyKey} className={control("soft", "px-3.5")}><LuCopy aria-hidden="true" /></button></div>
              {codeField(t.code, t.confirm, false, true)}
            </div>
          </div>
        )}
        {view.name === "ask" && <>{codeField(t.either, view.what === "stop" ? t.stop : t.renew, view.what === "stop")}<p className="mt-3 text-[0.9375rem] text-gris">{view.what === "stop" ? t.stopNote : t.renewNote}</p></>}
        {view.name === "codes" && (
          <div>
            <p className="font-semibold">{t.codesTitle}</p><p className="mt-1 text-gris">{t.codesText}</p>
            <ul data-codes className="my-5 grid grid-cols-2 gap-x-6 gap-y-2 rounded-2xl bg-black/25 p-5 text-center font-mono sm:grid-cols-5">{view.codes.map((code) => <li key={code}>{code}</li>)}</ul>
            <div className="flex flex-wrap gap-3"><button type="button" onClick={() => copy(view.codes.join("\n"))} className={control()}><LuCopy aria-hidden="true" />{t.copy}</button><button type="button" onClick={() => save(view.codes)} className={control()}><LuDownload aria-hidden="true" />{t.save}</button><button type="button" onClick={() => go({ name: "rest" })} className={control("main")}>{t.done}</button></div>
          </div>
        )}
        <p id="step-error" role="alert" className="text-[#ffcec8]">{error && <span className="mt-3 block">{error}</span>}</p>
        <p role="status" className="text-menta">{copied && <span className="mt-3 block">{t.copied}</span>}</p>
      </motion.div>
    </AnimatePresence>
  );
}

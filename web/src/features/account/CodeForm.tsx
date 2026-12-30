"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { Dictionary } from "@/i18n/es";
import { control, field } from "./controls";

/** Segundo paso al entrar. La sesión no existe hasta que el código es bueno. */
export function CodeForm({ t, back, restart }: { t: Dictionary["twoStep"]; back: string; restart: string }) {
  const [spare, setSpare] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<"" | "wrong" | "locked" | "expired" | "slow" | "failed">("");
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code")).replace(/\s/g, "");
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/auth/two-factor/${spare ? "verify-backup-code" : "verify-totp"}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      if (response.ok) { location.assign(back); return; }
      const reason = String((await response.json().catch(() => null))?.code ?? "");
      setError(/^INVALID_(CODE|BACKUP_CODE)$/.test(reason) ? "wrong" : reason === "ACCOUNT_TEMPORARILY_LOCKED" ? "locked" : /COOKIE|TOO_MANY_ATTEMPTS/.test(reason) ? "expired" : response.status === 429 ? "slow" : "failed");
    } catch { setError("failed"); }
    setBusy(false);
  }
  return (
    <form onSubmit={send}>
      <label htmlFor="code" className="mb-2 block font-semibold">{spare ? t.spare : t.code}</label>
      <input key={String(spare)} id="code" name="code" required autoFocus autoComplete={spare ? "off" : "one-time-code"} inputMode={spare ? "text" : "numeric"} maxLength={spare ? 11 : 7} placeholder={spare ? "abcde-12345" : "123 456"} aria-describedby="code-error" className={`${field} text-center text-xl tracking-[.12em]`} />
      <p id="code-error" role="alert" className="my-2 min-h-6 text-[#ffcec8]">{error && t.errors[error]} {error === "expired" && <Link href={restart} className="underline underline-offset-4">{t.restart}</Link>}</p>
      <button disabled={busy} className={control("main", "w-full")}>{t.enter}</button>
      <button type="button" onClick={() => { setSpare(!spare); setError(""); }} className="enlace mt-3 min-h-11 w-full font-semibold text-gris">{spare ? t.useApp : t.useSpare}</button>
    </form>
  );
}

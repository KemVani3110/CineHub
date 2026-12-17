"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CircleAlert, KeyRound, Loader2, Mail, MailCheck } from "lucide-react";
import Image from "next/image";
import Link from "@/components/mobile/MobileNavigation";
import { passwordResetError } from "@/lib/password-reset";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !email.trim()) return;
    submitting.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      }).catch(() => {
        throw { code: "auth/network-request-failed" };
      });
      if (!response.ok) throw await response.json().catch(() => null);
      setSent(true);
    } catch (error) {
      setError(passwordResetError(error));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-background px-4 py-8 text-foreground sm:py-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgba(79,209,197,0.14),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(56,105,187,0.20),transparent_50%)]" />
      <div className="w-full max-w-md">
        <div className="mb-5 flex items-center justify-center gap-2.5 sm:mb-6">
          <Image src="/logo.png" alt="" width={36} height={36} className="size-9 rounded-lg object-contain" />
          <span className="text-lg font-bold tracking-tight">CineHub</span>
        </div>
        <section aria-labelledby="reset-title" className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900/90 px-5 py-6 shadow-2xl shadow-black/30 sm:px-8 sm:py-8">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-cinehub-accent/65 to-transparent" />
          <div className="mb-4 grid size-12 place-items-center rounded-xl border border-cinehub-accent/25 bg-cinehub-accent/10 text-cinehub-accent">
            {sent ? <MailCheck aria-hidden="true" className="size-6" /> : <KeyRound aria-hidden="true" className="size-6" />}
          </div>
          <h1 id="reset-title" className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {sent ? "Check your email" : "Reset your password"}
          </h1>
          {sent ? (
            <div className="mt-3 space-y-4">
              <p className="break-words text-sm leading-6 text-slate-300" role="status">
                If <strong className="font-semibold text-white">{email.trim()}</strong> is registered, you’ll receive a link to choose a new password.
              </p>
              <div className="rounded-xl border border-slate-700/70 bg-slate-950/50 p-3 text-sm leading-6 text-slate-300">
                Check your spam folder if the link hasn’t arrived. You can still use Google sign-in if that’s how you usually sign in.
              </div>
              <Button type="button" variant="outline" className="min-h-11" onClick={() => setSent(false)}>Try again</Button>
            </div>
          ) : (
            <>
              <p className="mt-2 text-sm leading-6 text-slate-300">Enter the email you use to sign in to CineHub.</p>
              <form onSubmit={submit} aria-busy={pending} className="mt-6 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="reset-email" className="text-slate-200">Email address</Label>
                  <div className="relative">
                    <Mail aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="reset-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      required
                      readOnly={pending}
                      value={email}
                      onChange={(event) => { setEmail(event.target.value); setError(""); }}
                      className="h-12 border-slate-700 bg-slate-950/55 pl-10 text-base text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>
                {error && (
                  <p className="flex items-start gap-2 rounded-lg border border-rose-400/25 bg-rose-950/30 p-3 text-sm text-rose-200" role="alert">
                    <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    {error}
                  </p>
                )}
                <Button type="submit" className="h-12 w-full gap-2 rounded-lg bg-cinehub-accent font-bold text-slate-950 hover:bg-teal-300" disabled={pending}>
                  {pending ? "Sending…" : "Send reset link"}
                  {pending
                    ? <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
                    : <ArrowRight aria-hidden="true" className="size-4" />}
                </Button>
              </form>
            </>
          )}
          <div className="mt-5 border-t border-slate-700/70 pt-2">
            <Link href="/login" className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-teal-200 underline-offset-4 hover:text-teal-100 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cinehub-accent">
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back to sign in
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

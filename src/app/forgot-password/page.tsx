"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<"idle" | "sent" | "error">("idle");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setStatus("idle");
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setStatus("sent");
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "auth/user-not-found") {
        setStatus("sent");
      } else {
        setStatus("error");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-slate-950 px-4 py-10 text-white">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 sm:p-8">
        <h1 className="text-2xl font-bold">Reset your password</h1>
        <p className="mt-2 text-sm text-slate-300">Enter your account email to request a reset link.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="reset-email">Email address</Label>
            <Input id="reset-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <Button type="submit" className="min-h-11 w-full" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</Button>
        </form>
        {status === "sent" && <p className="mt-4 text-sm text-teal-200" role="status">If an account exists for this email, you’ll receive a password reset link.</p>}
        {status === "error" && <p className="mt-4 text-sm text-red-300" role="alert">Could not request a reset link. Please try again.</p>}
        <Link href="/login" className="mt-5 inline-flex min-h-11 items-center sm:min-h-10 text-sm text-teal-200 hover:underline">Back to sign in</Link>
      </div>
    </main>
  );
}

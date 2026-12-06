"use client";

import { useRef, useState } from "react";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { reportReasons } from "@/lib/review-moderation";

export default function ReportReview({ reviewKey, mediaId, mediaType, uid }: {
  reviewKey: string; mediaId: number; mediaType: "movie" | "tv"; uid?: string;
}) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef(false);
  return (
    <Dialog open={open} onOpenChange={(value) => { if (!sending.current) { setOpen(value); setError(""); } }}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="min-h-11 px-2 text-slate-300" disabled={sent}>
          <Flag aria-hidden="true" />{sent ? "Report submitted" : "Report review"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report review</DialogTitle>
          <DialogDescription>Choose why this review should be checked by a moderator.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={async (event) => {
          event.preventDefault();
          if (sending.current) return;
          const data = new FormData(event.currentTarget);
          sending.current = true;
          setPending(true);
          setError("");
          try {
            const response = await authenticatedFetch("/api/reviews/reports", {
              method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ reviewKey, mediaId, mediaType, reason: data.get("reason"), note: data.get("note") }),
            }, uid);
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "Could not submit the report.");
            setSent(true);
            setOpen(false);
          } catch (failure) {
            setError(failure instanceof Error ? failure.message : "Could not submit the report.");
          } finally {
            sending.current = false;
            setPending(false);
          }
        }}>
          <label className="grid gap-2 text-sm">Reason
            <select name="reason" required defaultValue="" disabled={pending} className="h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 text-slate-100">
              <option value="" disabled>Select a reason</option>
              {Object.entries(reportReasons).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-2 text-sm">Additional details (optional)<Textarea name="note" maxLength={500} disabled={pending} /></label>
          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Submitting…" : "Submit report"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

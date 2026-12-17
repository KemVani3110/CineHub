"use client";

import { useRef, useState } from "react";
import { useAppRouter as useRouter } from "@/components/mobile/MobileNavigation";
import { Ellipsis } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/use-toast";
import { authenticatedFetch } from "@/lib/firebase-auth-api";
import { moderationActions, reviewPriorities, type ModerationAction, type ReviewPriority, type SourceTriageAction } from "@/lib/review-moderation";

type Action = ModerationAction;
type Props = { id: string; version: number; uid: string } &
  ({ queue?: "reviews"; actions: ModerationAction[]; priority?: ReviewPriority } | { queue: "sources"; actions: SourceTriageAction[]; priority?: never });
const labels = moderationActions;
const descriptions: Record<Action, string> = {
  hide: "Hide this review from the public page. You can restore it from this report.",
  restore: "Show the review again if the author still has a review.",
  dismiss: "Close this report and record your decision.",
  review: "Move this report to In review.",
  note: "Add an internal note to the report history.",
  escalate: "Flag this issue in Admin Source Reports and leave the details needed to investigate it.",
  claim: "Move this case into My Work and take responsibility for reviewing it.",
  release: "Return the case to the shared queue so another moderator can take it.",
  priority: "Prioritized cases appear in the Priority queue.",
  reopen: "Move the report to In review for another assessment.",
  return: "Remove the Admin handoff and make the report available to moderators again.",
};

export default function ModerationReportActions({ id, version, actions, uid, queue = "reviews", priority }: Props) {
  const router = useRouter();
  const [action, setAction] = useState<Action | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const openingAction = useRef(false);

  async function submit(selection: Action, note: string, nextPriority: FormDataEntryValue | null) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await authenticatedFetch(queue === "sources" ? "/api/moderation/source-reports" : "/api/reviews/reports", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, version, action: selection, note, ...(selection === "priority" && { priority: nextPriority }) }),
      }, uid);
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.message || "Could not complete this action.");
      setAction(null);
      toast({ title: "Report updated" });
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not complete this action.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog open={Boolean(action)} onOpenChange={(open) => { if (!open && !pending.current) setAction(null); }}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="sm" className="h-9"><Ellipsis aria-hidden="true" />Actions</Button></DropdownMenuTrigger>
        <DropdownMenuContent align="start" onCloseAutoFocus={(event) => {
          if (openingAction.current) { event.preventDefault(); openingAction.current = false; }
        }}>
          {actions.map((option) => <DropdownMenuItem key={option} variant={option === "hide" ? "destructive" : "default"} onSelect={() => {
            openingAction.current = true; setAction(option); setError("");
          }}>{labels[option]}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
      {action && (
        <DialogContent>
          <DialogHeader><DialogTitle>{labels[action]}</DialogTitle>
            <DialogDescription>{action === "escalate" && queue === "reviews" ? "Send this case to the Admin review queue with a reason for the handoff." : descriptions[action]}</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const note = fields.get("note");
            void submit(action, typeof note === "string" ? note.trim() : "", fields.get("priority"));
          }}>
            {action === "priority" ? <label className="grid gap-2 text-sm">Priority
              <select name="priority" defaultValue="" required disabled={busy} className="h-11 rounded-lg border border-slate-700 bg-slate-950 px-3 text-slate-100">
                <option value="" disabled>Select a priority</option>
                {Object.entries(reviewPriorities).map(([value, label]) => <option key={value} value={value} disabled={value === priority}>{label}{value === priority ? " (current)" : ""}</option>)}
              </select>
            </label> : !["review", "claim", "release"].includes(action) && <label className="grid gap-2 text-sm">{action === "note" ? "Staff note" : "Reason"}<Textarea name="note" required maxLength={500} disabled={busy} /></label>}
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setAction(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Confirm"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}

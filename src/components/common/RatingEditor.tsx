"use client";

import { MessageSquare, Star, Trash2 } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useRating } from "@/hooks/useRating";
import { cn } from "@/lib/utils";
import type { Review } from "@/types/review";

interface RatingEditorProps {
  mediaId: number;
  mediaType: Review["mediaType"];
  title?: string;
  compact?: boolean;
}

type RatingDraft = { owner: string; score?: number; content?: string };
type RatingNotice = { owner: string; text: string; error?: boolean };

const stars = [1, 2, 3, 4, 5];
const maxReviewLength = 10000;

export function ratingEditorId(mediaType: Review["mediaType"], mediaId: number) {
  return `your-rating-${mediaType}-${mediaId}`;
}

export default function RatingEditor({ mediaId, mediaType, title, compact = false }: RatingEditorProps) {
  const id = useId();
  const rating = useRating(mediaId, mediaType, title);
  const [draft, setDraft] = useState<RatingDraft | null>(null);
  const [notice, setNotice] = useState<RatingNotice | null>(null);
  const [hover, setHover] = useState(0);
  const [showReview, setShowReview] = useState<boolean>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const processing = useRef(false);

  const owner = rating.user?.uid ?? rating.user?.email;
  const ownedDraft = draft?.owner === owner ? draft : null;
  const message = notice?.owner === owner ? notice : null;
  const savedReview = rating.userReview;
  const savedScore = rating.userRating?.rating ?? 0;
  const score = ownedDraft?.score ?? savedScore;
  const visibleScore = hover || score;
  const content = ownedDraft?.content ?? savedReview?.content ?? "";
  const reviewing = !compact || (showReview ?? Boolean(savedReview));
  const disabled = busy || rating.isLoading;
  const starsDisabled = busy || (rating.isLoading && !rating.authLoading);
  const hasChanges = score !== savedScore || content.trim() !== (savedReview?.content ?? "");
  const canSubmit = hasChanges && score > 0 && (!savedReview || Boolean(content.trim()));

  async function perform(action: (activeOwner: string) => Promise<void>) {
    if (processing.current) return;
    processing.current = true;
    setBusy(true);
    setNotice(null);
    let activeOwner: string | undefined;
    try {
      const activeUser = await rating.requireSession();
      if (!activeUser) return;
      activeOwner = activeUser.uid ?? activeUser.email;
      await action(activeOwner);
    } catch (error) {
      if (activeOwner === undefined) return;
      setNotice({
        owner: activeOwner,
        text: error instanceof Error ? error.message : "Could not update your rating. Try again.",
        error: true,
      });
    } finally {
      processing.current = false;
      setBusy(false);
    }
  }

  const selectScore = (selected: number) => perform(async (activeOwner) => {
    if (compact) {
      await rating.submitRating(activeOwner, selected);
      setNotice({ owner: activeOwner, text: "Rating saved." });
      return;
    }
    setDraft((previous) => ({
      ...(previous?.owner === activeOwner ? previous : null),
      owner: activeOwner,
      score: selected,
    }));
  });

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit || disabled) return;
    void perform(async (activeOwner) => {
      if (activeOwner !== owner) return;
      const review = ownedDraft?.content === undefined ? undefined : content.trim() || undefined;
      await rating.submitRating(activeOwner, score, review);
      setDraft(null);
      setNotice({ owner: activeOwner, text: review ? "Review saved." : "Rating saved." });
    });
  };

  const remove = () => perform(async (activeOwner) => {
    if (activeOwner !== owner) return;
    await rating.deleteRating(activeOwner);
    setDraft(null);
    setConfirmDelete(false);
    setShowReview(false);
    setNotice({ owner: activeOwner, text: savedReview ? "Review and rating removed." : "Rating removed." });
  });

  return (
    <form
      id={compact ? ratingEditorId(mediaType, mediaId) : undefined}
      onSubmit={save}
      tabIndex={compact ? -1 : undefined}
      onFocus={compact ? (event) => {
        if (event.target !== event.currentTarget) return;
        setShowReview(true);
        const form = event.currentTarget;
        requestAnimationFrame(() => {
          if (form.ownerDocument.activeElement === form) {
            form.querySelector("textarea")?.focus({ preventScroll: true });
          }
        });
      } : undefined}
      aria-labelledby={`${id}-title`}
      className={cn(compact
        ? "scroll-mt-24 rounded-lg focus:outline-2 focus:outline-offset-4 focus:outline-teal-300"
        : "self-start rounded-2xl border border-slate-700/65 bg-gradient-to-br from-teal-950/30 to-slate-900/70 p-4 sm:p-5")}
    >
      <h4 id={`${id}-title`} className={cn("font-semibold", compact ? "text-sm text-teal-200" : "text-lg text-white")}>Your rating</h4>
      <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", !compact && "mt-3")}>
        <fieldset disabled={starsDisabled} className="min-w-0">
          <legend className="sr-only">Choose a rating out of five stars</legend>
          <div className="grid max-w-55 grid-cols-5" onPointerLeave={() => setHover(0)}>
            {stars.map((star) => (
              <label
                key={star}
                className={cn("grid min-h-11 place-items-center", !starsDisabled && "cursor-pointer")}
                onPointerEnter={() => !starsDisabled && setHover(star)}
              >
                <input
                  type="radio"
                  name={`${id}-rating`}
                  value={star}
                  checked={score === star}
                  onChange={() => void selectScore(star)}
                  aria-label={`${star} out of 5 stars`}
                  className="peer sr-only"
                />
                <span className="grid size-11 place-items-center rounded-lg peer-focus-visible:outline-2 peer-focus-visible:outline-teal-300">
                  <Star aria-hidden="true" className={cn("size-5 sm:size-6", star <= visibleScore ? "fill-teal-300 text-teal-300" : "text-slate-400")} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <span className="text-sm font-semibold tabular-nums text-slate-200">{visibleScore || "–"}/5</span>
      </div>

      {rating.authLoading && <p role="status" className="mt-2 text-sm text-slate-400">Checking your session…</p>}
      {!rating.authLoading && rating.sessionError && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-rose-300">{rating.sessionError}</p>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void perform(async () => undefined)}>
            Retry
          </Button>
        </div>
      )}
      {!rating.authLoading && !rating.sessionError && !rating.user && (
        <p className="mt-2 text-sm text-slate-300">
          <button type="button" disabled={busy} onClick={() => void perform(async () => undefined)} className="rounded font-semibold text-teal-200 underline underline-offset-4">
            Sign in
          </button>{" "}
          to rate or write a review.
        </p>
      )}
      {rating.error && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-rose-300">Could not load your rating.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void rating.retry()}>Retry</Button>
        </div>
      )}
      {owner !== undefined && (
        <div className="mt-2 space-y-3">
          {compact && savedScore > 0 && (
            <Button type="button" variant="ghost" className="min-h-11 text-teal-200" aria-expanded={reviewing} onClick={() => setShowReview(!reviewing)}>
              <MessageSquare aria-hidden="true" /> {reviewing ? "Hide review" : savedReview ? "View review" : "Add review"}
            </Button>
          )}
          {reviewing && (!compact || savedScore > 0) && (
            <div className="space-y-3">
              <div>
                <label htmlFor={`${id}-review`} className="mb-1.5 block text-sm font-medium text-slate-200">
                  {savedReview ? "Your review" : "Write a review (optional)"}
                </label>
                {savedReview?.moderationHidden && <p className="mb-2 text-sm text-amber-200">Community moderation has hidden this review from the public.</p>}
                <Textarea
                  id={`${id}-review`}
                  value={content}
                  onChange={(event) => {
                    setDraft({ ...ownedDraft, owner, content: event.target.value });
                    setNotice(null);
                  }}
                  placeholder="What did you think?"
                  disabled={disabled || Boolean(rating.error)}
                  maxLength={maxReviewLength}
                  className="min-h-24 resize-y border-slate-700 bg-slate-950/60 text-base text-white placeholder:text-slate-400"
                />
              </div>
              <Button type="submit" disabled={disabled || !canSubmit || Boolean(rating.error)} className="min-h-11 bg-teal-300 font-semibold text-slate-950 hover:bg-teal-200">
                {busy ? "Saving…" : savedReview ? "Save review" : content.trim() ? "Post review" : "Save rating"}
              </Button>
            </div>
          )}
          {savedScore > 0 && (
            <AlertDialog open={confirmDelete} onOpenChange={(open) => !busy && setConfirmDelete(open)}>
              <AlertDialogTrigger asChild>
                <Button type="button" variant="ghost" disabled={disabled} className="min-h-11 text-rose-300 hover:text-rose-200">
                  <Trash2 aria-hidden="true" /> {savedReview ? "Delete review and rating" : "Remove rating"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{savedReview ? "Delete your review and rating?" : "Remove your rating?"}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {savedReview ? "Your review and stars will be removed from this title." : "Your stars will be removed from this title."}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                {message?.error && <p role="alert" className="text-sm text-rose-300">{message.text}</p>}
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={busy} className="min-h-11">Cancel</AlertDialogCancel>
                  <Button type="button" variant="destructive" disabled={busy} onClick={() => void remove()} className="min-h-11">
                    {busy ? "Removing…" : "Remove"}
                  </Button>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          {message && !(confirmDelete && message.error) && (
            <p role={message.error ? "alert" : "status"} className={cn("text-sm", message.error ? "text-rose-300" : "text-teal-200")}>{message.text}</p>
          )}
        </div>
      )}
    </form>
  );
}

export const reportReasons = {
  spam: "Spam",
  harassment: "Harassment or abusive language",
  spoiler: "Unmarked spoiler",
  other: "Other",
} as const;

export const reportStatuses = {
  new: "New",
  reviewing: "In review",
  resolved: "Resolved",
} as const;

export const moderationActions = {
  review: "Start review",
  hide: "Hide review",
  restore: "Restore review",
  dismiss: "Dismiss report",
  note: "Add staff note",
  claim: "Assign to me",
  release: "Release assignment",
  priority: "Set priority",
  reopen: "Reopen report",
  escalate: "Escalate to Admin",
  return: "Return to queue",
} as const;

export const sourceTriageActions = {
  review: "Start review",
  escalate: "Escalate to Admin",
  note: "Add staff note",
} as const;

export type ReportReason = keyof typeof reportReasons;
export type ReportStatus = keyof typeof reportStatuses;
export type ModerationAction = keyof typeof moderationActions;
export type SourceTriageAction = keyof typeof sourceTriageActions;
export const reviewPriorities = { normal: "Normal", high: "High", urgent: "Urgent" } as const;
export type ReviewPriority = keyof typeof reviewPriorities;

export function isActiveSourceReport(status?: string) {
  return !status || status === "open" || status === "reviewing";
}

export function isPendingContactMessage(status?: string) {
  return !status || status === "new" || status === "open" || status === "unread";
}

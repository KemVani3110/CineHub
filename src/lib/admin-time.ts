import { DAY_MS, VIETNAM_OFFSET_MS, parseScheduleDate } from "@/lib/vietnamese-film-schedule";

export const ADMIN_TIME_ZONE = "Asia/Ho_Chi_Minh";
const dateParts = { month: "short", day: "numeric", year: "numeric" } as const;
const clockParts = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } as const;
const formatters = {
  date: new Intl.DateTimeFormat("en-US", { ...dateParts, timeZone: ADMIN_TIME_ZONE }),
  time: new Intl.DateTimeFormat("en-US", { ...clockParts, timeZone: ADMIN_TIME_ZONE }),
  dateTime: new Intl.DateTimeFormat("en-US", { ...dateParts, ...clockParts, timeZone: ADMIN_TIME_ZONE }),
};

export function formatAdminTime(value: Date | string | null | undefined, style: keyof typeof formatters = "dateTime") {
  const date = typeof value === "string" ? new Date(value) : value;
  return date && Number.isFinite(date.getTime()) ? formatters[style].format(date) : "Not recorded";
}

export function vietnamDateStart(value: string) {
  const day = parseScheduleDate(value);
  return day === null ? null : day * DAY_MS - VIETNAM_OFFSET_MS;
}

export function countRecentlySignedIn(users: readonly { lastLoginAt: string | null }[], now = Date.now()) {
  const since = now - 7 * DAY_MS;
  return users.filter(({ lastLoginAt }) => {
    const time = lastLoginAt ? Date.parse(lastLoginAt) : NaN;
    return time >= since && time <= now;
  }).length;
}

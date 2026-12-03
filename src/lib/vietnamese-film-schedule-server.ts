import { adminDb, serverTimestamp } from "@/lib/firebase-admin";
import { FieldPath } from "firebase-admin/firestore";
import {
  chooseAutomaticFilm,
  dayToDate,
  defaultVietnameseFilms,
  parseScheduleDate,
  resolveVietnameseFilm,
  vietnamDay,
  vietnameseFilmScheduleCollection,
  vietnamWeekStart,
  weekDates,
  type VietnameseFilm,
  type VietnameseFilmWeek,
} from "@/lib/vietnamese-film-schedule";

const automaticPrefix = "auto-day-";

export function vietnameseFilmScheduleRefs() {
  const schedule = adminDb.collection(vietnameseFilmScheduleCollection);
  return {
    schedule,
    weekly: (weekStart: number) => schedule.doc(`week-${dayToDate(weekStart)}`),
    automatic: (day: number) => schedule.doc(automaticPrefix + dayToDate(day)),
    pool: schedule.doc("automatic-pool").collection("films"),
  };
}

type Doc = FirebaseFirestore.DocumentSnapshot;

function readFilm(doc: Doc): VietnameseFilm | null {
  const film = doc.data()?.film as VietnameseFilm | undefined;
  return film?.id && film.title && film.backdrop ? film : null;
}

function mergePool(pool: FirebaseFirestore.QuerySnapshot) {
  const films = new Map<number, VietnameseFilm>(defaultVietnameseFilms.map((film) => [film.id, film]));
  for (const doc of pool.docs) {
    const id = Number(doc.id);
    if (!Number.isSafeInteger(id) || id <= 0) continue;
    if (doc.get("enabled") === false) {
      films.delete(id);
      continue;
    }
    const film = readFilm(doc);
    if (film?.id === id) films.set(id, film);
  }
  return [...films.values()].sort((left, right) => left.title.localeCompare(right.title, "vi"));
}

type Refs = ReturnType<typeof vietnameseFilmScheduleRefs>;

function recentAutomaticPicks(refs: Refs, before: number) {
  return refs.schedule.orderBy(FieldPath.documentId())
    .startAt(automaticPrefix)
    .endBefore(refs.automatic(before).id);
}

function automaticHistory(history: FirebaseFirestore.QuerySnapshot) {
  return new Map(history.docs.flatMap((doc) => {
    const film = readFilm(doc);
    return film ? [[doc.id, film] as const] : [];
  }).reverse());
}

async function lockAutomaticDay(refs: Refs, day: number) {
  const ref = refs.automatic(day);
  return adminDb.runTransaction(async (transaction) => {
    const automatic = await transaction.get(ref);
    const alreadySelected = readFilm(automatic);
    if (alreadySelected) return alreadySelected;

    const pool = mergePool(await transaction.get(refs.pool));
    if (!pool.length) return null;
    const history = automaticHistory(await transaction.get(recentAutomaticPicks(refs, day)));
    const selected = chooseAutomaticFilm(pool, Array.from(history.values(), (film) => film.id));
    if (selected) transaction.set(ref, { film: selected, assignedAt: serverTimestamp() });
    return selected;
  });
}

async function readWeek(refs: Refs, start: number, dates: string[]) {
  const [weekly, ...daily] = await adminDb.getAll(
    refs.weekly(start),
    ...dates.map((date) => refs.schedule.doc(date)),
  );
  const schedule = Object.fromEntries(daily.flatMap((doc) => {
    const film = readFilm(doc);
    return film ? [[doc.id, film]] : [];
  }));
  return { dates, schedule, weekly: readFilm(weekly) };
}

export async function getFeaturedVietnameseFilm(now = Date.now()) {
  const today = vietnamDay(now);
  const date = dayToDate(today);
  const refs = vietnameseFilmScheduleRefs();
  const start = vietnamWeekStart(today);
  const [daily, weekly, automatic] = await adminDb.getAll(
    refs.schedule.doc(date), refs.weekly(start), refs.automatic(today),
  );
  const dailyFilm = readFilm(daily);
  const weeklyFilm = readFilm(weekly);
  const locked = readFilm(automatic);
  const automaticFilm = dailyFilm || weeklyFilm ? locked : locked ?? await lockAutomaticDay(refs, today);
  return { day: today, ...resolveVietnameseFilm(date, dailyFilm, weeklyFilm, automaticFilm) };
}

export async function getVietnameseFilmWeek(day: number, now = Date.now()): Promise<VietnameseFilmWeek> {
  const today = vietnamDay(now);
  const refs = vietnameseFilmScheduleRefs();
  const start = vietnamWeekStart(day);
  const currentStart = vietnamWeekStart(today);
  const nextStart = currentStart + 7;
  const currentDate = dayToDate(today);
  const nextDate = dayToDate(nextStart);
  const selectedWeek = readWeek(refs, start, weekDates(day));
  const [selected, poolSnapshot, historySnapshot, current, next] = await Promise.all([
    selectedWeek,
    refs.pool.get(),
    recentAutomaticPicks(refs, today + 1).get(),
    start === currentStart ? selectedWeek : readWeek(refs, currentStart, [currentDate]),
    start === nextStart ? selectedWeek : readWeek(refs, nextStart, [nextDate]),
  ]);
  const pool = mergePool(poolSnapshot);
  const history = automaticHistory(historySnapshot);
  const todayKey = refs.automatic(today).id;
  if (pool.length && !history.has(todayKey)) {
    const film = await lockAutomaticDay(refs, today);
    if (film) history.set(todayKey, film);
  }
  const recent = [...history].sort(([left], [right]) => right.localeCompare(left));
  const recentIds = recent.map(([, film]) => film.id);
  function autoForDate(date: number) {
    const key = refs.automatic(date).id;
    const saved = history.get(key);
    if (saved) return saved;
    if (date > today) return chooseAutomaticFilm(pool, recentIds, date - today - 1);
    const previous = recent.filter(([id]) => id < key);
    const anchor = previous[0]?.[0] ?? recent.at(-1)?.[0] ?? todayKey;
    const anchorDay = parseScheduleDate(anchor.slice(automaticPrefix.length)) ?? today;
    return chooseAutomaticFilm(pool, previous.map(([, film]) => film.id), date - anchorDay - (previous.length ? 1 : 0));
  }
  const automatic = Object.fromEntries(selected.dates.flatMap((date, index) => {
    const film = autoForDate(start + index);
    return film ? [[date, film]] : [];
  }));
  return {
    ...selected, pool, automatic,
    current: resolveVietnameseFilm(currentDate, current.schedule[currentDate], current.weekly, autoForDate(today)),
    next: resolveVietnameseFilm(nextDate, next.schedule[nextDate], next.weekly, autoForDate(nextStart)),
  };
}

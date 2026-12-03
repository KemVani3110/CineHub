export type VietnameseFilm = {
  id: number;
  title: string;
  backdrop: string;
  poster?: string;
  description: string;
  englishDescription?: string;
};

export type VietnameseFilmMode = "day" | "week" | "auto";

export type ScheduledVietnameseFilm = {
  date: string;
  film: VietnameseFilm | null;
  mode: VietnameseFilmMode;
};

export type VietnameseFilmWeek = {
  dates: string[];
  schedule: Record<string, VietnameseFilm>;
  weekly: VietnameseFilm | null;
  automatic: Record<string, VietnameseFilm>;
  pool: VietnameseFilm[];
  current: ScheduledVietnameseFilm;
  next: ScheduledVietnameseFilm;
};

export const defaultVietnameseFilms = [
  {
    id: 618010,
    title: "Mắt Biếc",
    backdrop: "/DwTyJZKMH7rcJFDpQ5X3fZs6K9.jpg",
    description: "Chuyện tình đầu của Ngạn và Hà Lan, chuyển thể từ truyện của Nguyễn Nhật Ánh.",
    englishDescription: "Ngạn and Hà Lan’s first love, adapted from the novel by Nguyễn Nhật Ánh.",
  },
  {
    id: 567973,
    title: "Hai Phượng",
    backdrop: "/jXc41btarmyCRM9WMDzJ4b0zpRW.jpg",
    description: "Một người mẹ lần theo đường dây bắt cóc để tìm lại con gái.",
    englishDescription: "A mother tracks a kidnapping ring to bring her daughter home.",
  },
  {
    id: 787459,
    title: "Bố Già",
    backdrop: "/qJbXpfICmJAh911109wPSBNf0UO.jpg",
    description: "Chuyện cha con trong một con hẻm Sài Gòn, nơi tình thương và những kỳ vọng thường va vào nhau.",
    englishDescription: "A father and son in a Saigon alley struggle to balance family love and expectations.",
  },
  {
    id: 361996,
    title: "Tôi Thấy Hoa Vàng Trên Cỏ Xanh",
    backdrop: "/scpWtLGk723uoc2Ke8cFvvYEKpB.jpg",
    description: "Tuổi thơ của hai anh em ở làng quê, với những ngày rong chơi và cả những lần làm nhau buồn.",
    englishDescription: "Two brothers grow up in the countryside, sharing adventures and learning how easily they can hurt each other.",
  },
  {
    id: 386084,
    title: "Em Là Bà Nội Của Anh",
    backdrop: "/1AwFsDQ4UEhmGHItdMSuMqiDonm.jpg",
    description: "Một người bà bất ngờ trở lại tuổi đôi mươi và có cơ hội theo đuổi giấc mơ ca hát.",
    englishDescription: "A grandmother unexpectedly returns to her twenties and gets another chance to pursue singing.",
  },
  {
    id: 543294,
    title: "Song Lang",
    backdrop: "/5VQ6YZo4nYY7N2ubJ0StQLkbdxe.jpg",
    description: "Một tay đòi nợ gặp kép hát cải lương giữa Sài Gòn thập niên 1980.",
    englishDescription: "A debt collector meets a traditional opera performer in 1980s Saigon.",
  },
  {
    id: 637997,
    title: "Ròm",
    backdrop: "/usoBlCf6PKEpv9ypUdYfXQGYSB8.jpg",
    description: "Cậu bé làm cò đề tìm đường mưu sinh trong một khu chung cư cũ ở Sài Gòn.",
    englishDescription: "A boy earns a living running lottery bets in an old Saigon apartment complex.",
  },
] satisfies VietnameseFilm[];

export const DAY_MS = 24 * 60 * 60 * 1000;
export const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

export function vietnamDay(now = Date.now()) {
  return Math.floor((now + VIETNAM_OFFSET_MS) / DAY_MS);
}

export function dayToDate(day: number) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

export function parseScheduleDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const day = Date.parse(date + "T00:00:00Z") / DAY_MS;
  return Number.isInteger(day) && dayToDate(day) === date ? day : null;
}

export function weekDates(day: number) {
  const monday = vietnamWeekStart(day);
  return Array.from({ length: 7 }, (_, index) => dayToDate(monday + index));
}

export function vietnamWeekStart(day: number) {
  const weekday = new Date(day * DAY_MS).getUTCDay();
  return day - ((weekday + 6) % 7);
}

export function chooseAutomaticFilm(
  films: VietnameseFilm[],
  recentFilmIds: number[],
  daysAhead = 0,
): VietnameseFilm | null {
  if (!films.length) return null;
  const recency = new Map<number, number>();
  recentFilmIds.forEach((id, index) => {
    if (!recency.has(id)) recency.set(id, index);
  });
  // Play unused films first, then rotate from least to most recently played.
  const age = (film: VietnameseFilm) => recency.get(film.id) ?? recentFilmIds.length;
  const shuffleKey = (film: VietnameseFilm) => Math.imul(film.id ^ (film.id >>> 16), 0x9e3779b1) >>> 0;
  const ordered = [...films].sort((first, second) => age(second) - age(first) || shuffleKey(first) - shuffleKey(second));
  return ordered[(daysAhead % ordered.length + ordered.length) % ordered.length];
}

export function defaultFilmForDay(day: number) {
  return chooseAutomaticFilm(defaultVietnameseFilms, [], day);
}

export function resolveVietnameseFilm(
  date: string,
  daily: VietnameseFilm | null | undefined,
  weekly: VietnameseFilm | null,
  automatic: VietnameseFilm | null,
): ScheduledVietnameseFilm {
  if (daily) return { date, film: daily, mode: "day" };
  if (weekly) return { date, film: weekly, mode: "week" };
  return { date, film: automatic, mode: "auto" };
}

export const vietnameseFilmScheduleCollection = "vietnamese_film_schedule";

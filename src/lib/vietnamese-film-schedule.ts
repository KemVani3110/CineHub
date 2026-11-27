export type VietnameseFilm = {
  id: number;
  title: string;
  backdrop: string;
  description: string;
};

export const defaultVietnameseFilms = [
  {
    id: 618010,
    title: "Mắt Biếc",
    backdrop: "/DwTyJZKMH7rcJFDpQ5X3fZs6K9.jpg",
    description: "Chuyện tình đầu của Ngạn và Hà Lan, chuyển thể từ truyện của Nguyễn Nhật Ánh.",
  },
  {
    id: 567973,
    title: "Hai Phượng",
    backdrop: "/jXc41btarmyCRM9WMDzJ4b0zpRW.jpg",
    description: "Một người mẹ lần theo đường dây bắt cóc để tìm lại con gái.",
  },
  {
    id: 787459,
    title: "Bố Già",
    backdrop: "/qJbXpfICmJAh911109wPSBNf0UO.jpg",
    description: "Chuyện cha con trong một con hẻm Sài Gòn, nơi tình thương và những kỳ vọng thường va vào nhau.",
  },
  {
    id: 361996,
    title: "Tôi Thấy Hoa Vàng Trên Cỏ Xanh",
    backdrop: "/scpWtLGk723uoc2Ke8cFvvYEKpB.jpg",
    description: "Tuổi thơ của hai anh em ở làng quê, với những ngày rong chơi và cả những lần làm nhau buồn.",
  },
  {
    id: 386084,
    title: "Em Là Bà Nội Của Anh",
    backdrop: "/1AwFsDQ4UEhmGHItdMSuMqiDonm.jpg",
    description: "Một người bà bất ngờ trở lại tuổi đôi mươi và có cơ hội theo đuổi giấc mơ ca hát.",
  },
  {
    id: 543294,
    title: "Song Lang",
    backdrop: "/5VQ6YZo4nYY7N2ubJ0StQLkbdxe.jpg",
    description: "Một tay đòi nợ gặp kép hát cải lương giữa Sài Gòn thập niên 1980.",
  },
  {
    id: 637997,
    title: "Ròm",
    backdrop: "/usoBlCf6PKEpv9ypUdYfXQGYSB8.jpg",
    description: "Cậu bé làm cò đề tìm đường mưu sinh trong một khu chung cư cũ ở Sài Gòn.",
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
  const weekday = new Date(day * DAY_MS).getUTCDay();
  const monday = day - ((weekday + 6) % 7);
  return Array.from({ length: 7 }, (_, index) => dayToDate(monday + index));
}

export function defaultFilmForDay(day: number) {
  const count = defaultVietnameseFilms.length;
  return defaultVietnameseFilms[((day % count) + count) % count];
}

export const vietnameseFilmScheduleCollection = "vietnamese_film_schedule";

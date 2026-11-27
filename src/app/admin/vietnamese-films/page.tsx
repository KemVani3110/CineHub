import type { Metadata } from "next";
import VietnameseFilmSchedule from "@/components/admin/VietnameseFilmSchedule";
import { dayToDate, vietnamDay } from "@/lib/vietnamese-film-schedule";

export const metadata: Metadata = {
  title: "Vietnamese Film Schedule | CineHub Admin",
};

export default function VietnameseFilmsPage() {
  return <VietnameseFilmSchedule initialDate={dayToDate(vietnamDay())} />;
}

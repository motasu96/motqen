import { platformNow } from "@/lib/timeSlots";

// This year's Ramadan. The start is the expected date: change it here (web and
// app) if the moon sighting moves it. Dates are Gaza dates.
export const RAMADAN = { season: 1448, start: "2027-02-08", days: 30 };

export type CircleSeason = "ramadan" | "last_ten";

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const RAMADAN_END = addDays(RAMADAN.start, RAMADAN.days - 1);

// The dates a circle of each kind runs between.
export function seasonDates(season: CircleSeason): { startsOn: string; endsOn: string } {
  return { startsOn: season === "last_ten" ? addDays(RAMADAN.start, 20) : RAMADAN.start, endsOn: RAMADAN_END };
}

// 0 before Ramadan, 1..30 during it, 31 once it is over.
export function ramadanDay(todayIso: string = platformNow().iso): number {
  const diff = Math.round((Date.parse(`${todayIso}T00:00:00Z`) - Date.parse(`${RAMADAN.start}T00:00:00Z`)) / 86400000);
  return Math.min(Math.max(diff + 1, 0), RAMADAN.days + 1);
}

// The season's pages stay up for a month after it ends, for the certificates.
export function isRamadanSeason(todayIso: string = platformNow().iso): boolean {
  return todayIso <= addDays(RAMADAN_END, 30);
}

export type KhatmaChallenge = { goal: number; juz_done: number; last_read_on: string | null };

export type KhatmaStatus = {
  total: number;
  percent: number;
  completed: boolean;
  readToday: boolean;
  // Juz' that should already have been read by the end of yesterday.
  behind: number;
};

export function khatmaStatus(c: KhatmaChallenge, todayIso: string = platformNow().iso): KhatmaStatus {
  const total = c.goal * 30;
  const day = ramadanDay(todayIso);
  const dueByYesterday = Math.min(total, c.goal * Math.max(day - 1, 0));
  return {
    total,
    percent: Math.round((c.juz_done / total) * 100),
    completed: c.juz_done >= total,
    readToday: c.last_read_on === todayIso,
    behind: Math.max(0, dueByYesterday - c.juz_done),
  };
}

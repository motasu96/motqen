// Canonical time-of-day values ("HH:MM", 24h) used for teacher availability
// and booking slots. Kept locale-independent in storage; formatted for
// display via formatTimeSlot() so Arabic/English render correctly.

export const TIME_SLOT_OPTIONS: string[] = Array.from({ length: 29 }, (_, i) => {
  const totalMinutes = 8 * 60 + i * 30; // 08:00 .. 22:00, every 30 minutes
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
});

// Circles can also meet early and late (after Fajr, after Tarawih).
export const GROUP_TIME_OPTIONS: string[] = Array.from({ length: 38 }, (_, i) => {
  const totalMinutes = 5 * 60 + i * 30; // 05:00 .. 23:30
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
});

export const DEFAULT_AVAILABLE_TIMES = ["16:00", "17:30", "19:00", "20:30"];

// A time as the canonical "HH:MM" it is compared and stored by. Also reads the
// labels older bookings and group circles were saved with ("4:00 م",
// "4:00 PM"); anything else comes back unchanged.
export function normalizeTimeSlot(value: string): string {
  const m = /^(\d{1,2}):(\d{2})\s*(ص|م|am|pm)?$/i.exec(value.trim());
  if (!m) return value;
  let h = parseInt(m[1], 10);
  const marker = (m[3] ?? "").toLowerCase();
  if ((marker === "م" || marker === "pm") && h < 12) h += 12;
  if ((marker === "ص" || marker === "am") && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

// Every lesson date and time on the platform is Gaza time, wherever the
// teacher or student is. (The database uses the same zone: see
// booking_starts_at in migration 0034.)
export const PLATFORM_TIME_ZONE = "Asia/Gaza";

const pad = (n: number) => String(n).padStart(2, "0");

function wallClock(at: Date, timeZone?: string): { iso: string; minutes: number; asUtc: number } {
  const parts: Record<string, number> = {};
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  });
  for (const p of format.formatToParts(at)) parts[p.type] = Number(p.value);
  const hour = parts.hour % 24; // some engines write midnight as 24
  return {
    iso: `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`,
    minutes: hour * 60 + parts.minute,
    asUtc: Date.UTC(parts.year, parts.month - 1, parts.day, hour, parts.minute),
  };
}

// The date ("YYYY-MM-DD") and minutes since midnight in Gaza.
export function platformNow(at: Date = new Date()): { iso: string; minutes: number } {
  const { iso, minutes } = wallClock(at, PLATFORM_TIME_ZONE);
  return { iso, minutes };
}

// What a Gaza date and time is on this device's own clock, or null when it
// reads the same (or can't be worked out).
export function deviceTime(iso: string, time: string): { iso: string; hhmm: string } | null {
  const hhmm = normalizeTimeSlot(time);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const target = Date.parse(`${iso}T${hhmm}:00Z`);
  // Twice, so a guess landing across a clock change is corrected.
  let instant = target;
  for (let i = 0; i < 2; i++) instant += target - wallClock(new Date(instant), PLATFORM_TIME_ZONE).asUtc;
  const local = wallClock(new Date(instant));
  const localHhmm = `${pad(Math.floor(local.minutes / 60))}:${pad(local.minutes % 60)}`;
  return local.iso === iso && localHhmm === hhmm ? null : { iso: local.iso, hhmm: localHhmm };
}

export function formatTimeSlot(value: string, locale: string): string {
  const [hStr, mStr] = normalizeTimeSlot(value).split(":");
  const h24 = parseInt(hStr, 10);
  if (Number.isNaN(h24)) return value;
  const m = mStr ?? "00";
  const isPm = h24 >= 12;
  let h12 = h24 % 12;
  if (h12 === 0) h12 = 12;
  const suffix = locale === "ar" ? (isPm ? "م" : "ص") : isPm ? "PM" : "AM";
  return `${h12}:${m} ${suffix}`;
}

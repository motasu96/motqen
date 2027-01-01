// Canonical time-of-day values ("HH:MM", 24h) used for teacher availability
// and booking slots. Kept locale-independent in storage; formatted for
// display via formatTimeSlot() so Arabic/English render correctly.

export const TIME_SLOT_OPTIONS: string[] = Array.from({ length: 29 }, (_, i) => {
  const totalMinutes = 8 * 60 + i * 30; // 08:00 .. 22:00, every 30 minutes
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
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

// A date's calendar day where the user is. toISOString() gives the UTC day,
// which after midnight is still yesterday for anyone east of Greenwich.
export function localIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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

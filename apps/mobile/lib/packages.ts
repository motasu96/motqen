import { supabase } from "./supabase";

// Mirrors lib/supabase/packages.ts on the website: the student's private-lesson
// balance and the packages on offer (migration 0034).

export type BookingCredit = { lessonsLeft: number; trialAvailable: boolean };

export type LessonPackage = { id: string; name: string; lessons_count: number; price_usd: number };

// Null when it can't be read, notably before the migration has been run, so
// callers keep the old behaviour instead of blocking booking.
export async function getMyBookingCredit(): Promise<BookingCredit | null> {
  const { data, error } = await supabase.rpc("my_booking_credit");
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as
    | { lessons_left: number | null; trial_available: boolean | null }
    | null
    | undefined;
  if (!row) return null;
  return { lessonsLeft: row.lessons_left ?? 0, trialAvailable: Boolean(row.trial_available) };
}

export async function listActivePackages(): Promise<LessonPackage[]> {
  const { data } = await supabase
    .from("packages")
    .select("id, name, lessons_count, price_usd")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  return ((data ?? []) as LessonPackage[]).map((p) => ({ ...p, price_usd: Number(p.price_usd) }));
}

// Which of these bookings were charged neither to a package nor to the free
// trial, so still need the "contact us for the price" step.
export async function listUnchargedBookingIds(ids: string[]): Promise<string[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select("id")
    .in("id", ids)
    .is("student_package_id", null)
    .eq("is_trial", false);
  return error ? ids : (data ?? []).map((b) => b.id as string);
}

export function lessonsLabel(count: number): string {
  if (count === 1) return "حصة واحدة";
  if (count === 2) return "حصتان";
  return count >= 3 && count <= 10 ? `${count} حصص` : `${count} حصة`;
}

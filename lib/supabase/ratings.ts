import { SupabaseClient } from "@supabase/supabase-js";

export type RatingSummary = { average: number; count: number };

// Average rating per teacher, worked out from the reviews students actually
// wrote. (teachers.rating is a column that defaults to 5.0, so it must not be
// shown as if students had given it.)
export async function getTeacherRatings(supabase: SupabaseClient, teacherIds?: string[]): Promise<Map<string, RatingSummary>> {
  let query = supabase.from("teacher_reviews").select("teacher_id, rating");
  if (teacherIds) query = query.in("teacher_id", teacherIds);
  const { data } = await query;
  const totals = new Map<string, { sum: number; count: number }>();
  for (const r of (data ?? []) as { teacher_id: string; rating: number }[]) {
    const t = totals.get(r.teacher_id) ?? { sum: 0, count: 0 };
    totals.set(r.teacher_id, { sum: t.sum + r.rating, count: t.count + 1 });
  }
  return new Map(Array.from(totals, ([id, t]) => [id, { average: Math.round((t.sum / t.count) * 10) / 10, count: t.count }]));
}

import { SupabaseClient } from "@supabase/supabase-js";
import { KhatmaChallenge, RAMADAN } from "./ramadan";

// The Ramadan khatma challenge (web migration 0037): one row per student per year.

export async function getMyKhatma(supabase: SupabaseClient, studentId: string): Promise<KhatmaChallenge | null> {
  const { data } = await supabase
    .from("khatma_challenges")
    .select("goal, juz_done, last_read_on")
    .eq("student_id", studentId)
    .eq("season", RAMADAN.season)
    .maybeSingle();
  return (data as KhatmaChallenge | null) ?? null;
}

export async function saveMyKhatma(supabase: SupabaseClient, studentId: string, c: KhatmaChallenge): Promise<boolean> {
  const { error } = await supabase.from("khatma_challenges").upsert({
    student_id: studentId,
    season: RAMADAN.season,
    goal: c.goal,
    juz_done: c.juz_done,
    last_read_on: c.last_read_on,
    updated_at: new Date().toISOString(),
  });
  return !error;
}

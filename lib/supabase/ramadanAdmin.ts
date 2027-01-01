import { SupabaseClient } from "@supabase/supabase-js";
import { RAMADAN } from "@/lib/ramadan";
import { Gender } from "./certificates";

// One row per student taking part this Ramadan, for the admin's overview.
export type RamadanParticipant = {
  studentId: string;
  name: string;
  gender: Gender;
  khatma: { goal: number; juzDone: number } | null;
  circle: { title: string; teacherId: string; attended: number } | null;
  issued: { khatma: boolean; circle: boolean };
};

type Named = { full_name: string | null } | { full_name: string | null }[] | null;
const first = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

export async function listRamadanParticipants(supabase: SupabaseClient): Promise<RamadanParticipant[]> {
  const [{ data: khatmas }, { data: circles }] = await Promise.all([
    supabase.from("khatma_challenges").select("student_id, goal, juz_done, profiles(full_name)").eq("season", RAMADAN.season),
    supabase
      .from("group_sessions")
      .select("id, title, teacher_id, group_enrollments(student_id, profiles(full_name))")
      .not("season", "is", null)
      .gte("ends_on", RAMADAN.start),
  ]);

  const people = new Map<string, RamadanParticipant>();
  const person = (id: string, profile: unknown) => {
    const existing = people.get(id);
    if (existing) return existing;
    const created: RamadanParticipant = {
      studentId: id,
      name: first(profile as Named)?.full_name ?? "",
      gender: "male",
      khatma: null,
      circle: null,
      issued: { khatma: false, circle: false },
    };
    people.set(id, created);
    return created;
  };

  for (const k of khatmas ?? []) {
    person(k.student_id as string, k.profiles).khatma = { goal: k.goal as number, juzDone: k.juz_done as number };
  }
  for (const g of circles ?? []) {
    for (const e of (g.group_enrollments ?? []) as { student_id: string; profiles: unknown }[]) {
      const p = person(e.student_id, e.profiles);
      p.circle ??= { title: g.title as string, teacherId: g.teacher_id as string, attended: 0 };
    }
  }

  const ids = Array.from(people.keys());
  if (ids.length === 0) return [];
  const circleIds = (circles ?? []).map((g) => g.id as string);
  const [{ data: students }, { data: attendance }, { data: certificates }] = await Promise.all([
    supabase.from("students").select("id, gender").in("id", ids),
    supabase.from("group_attendance").select("student_id").in("group_id", circleIds).eq("attended", true),
    supabase.from("certificates").select("student_id, course_slug").eq("scope", "ramadan").gte("issued_at", RAMADAN.start),
  ]);
  for (const s of students ?? []) {
    const p = people.get(s.id as string);
    if (p) p.gender = (s.gender as Gender) ?? "male";
  }
  for (const a of attendance ?? []) {
    const p = people.get(a.student_id as string);
    if (p?.circle) p.circle.attended += 1;
  }
  for (const c of certificates ?? []) {
    const p = people.get(c.student_id as string);
    if (p) p.issued[c.course_slug === "circle" ? "circle" : "khatma"] = true;
  }
  return Array.from(people.values()).sort((a, b) => a.name.localeCompare(b.name, "ar"));
}

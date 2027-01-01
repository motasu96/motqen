import { SupabaseClient } from "@supabase/supabase-js";
import { CircleSeason, seasonDates } from "@/lib/ramadan";
import { platformNow } from "@/lib/timeSlots";

export type GroupSessionRow = {
  id: string;
  teacher_id: string;
  title: string;
  title_en: string | null;
  program_slug: string | null;
  course_slug: string | null;
  day_of_week: number;
  // Added by migration 0037; missing until it has been run.
  days_of_week?: number[] | null;
  season?: CircleSeason | null;
  starts_on?: string | null;
  ends_on?: string | null;
  session_time: string;
  capacity: number;
  created_at: string;
};

export function groupDays(g: Pick<GroupSessionRow, "day_of_week" | "days_of_week">): number[] {
  return g.days_of_week?.length ? g.days_of_week : [g.day_of_week];
}

export function groupHasEnded(g: Pick<GroupSessionRow, "ends_on">): boolean {
  return Boolean(g.ends_on && g.ends_on < platformNow().iso);
}

// Seats taken per circle. A student can only read their own enrollment, so
// counting rows gives them the wrong number.
export async function getGroupSeats(supabase: SupabaseClient): Promise<Map<string, number> | null> {
  const { data, error } = await supabase.rpc("group_seats");
  if (error) return null;
  return new Map(((data ?? []) as { group_id: string; taken: number }[]).map((r) => [r.group_id, r.taken]));
}

export type GroupMember = { id: string; name: string };

export type GroupWithMembers = GroupSessionRow & {
  teacherName: string;
  enrolledCount: number;
  enrolledNames: string[];
  enrolledMembers: GroupMember[];
};

async function attachMembers(
  supabase: SupabaseClient,
  groups: (GroupSessionRow & { teacherName: string })[]
): Promise<GroupWithMembers[]> {
  if (groups.length === 0) return [];
  const ids = groups.map((g) => g.id);
  const { data: enrollments } = await supabase
    .from("group_enrollments")
    .select("group_id, student_id, profiles(full_name)")
    .in("group_id", ids);

  const membersByGroup = new Map<string, GroupMember[]>();
  for (const e of enrollments ?? []) {
    const profile = e.profiles as unknown as { full_name: string | null } | { full_name: string | null }[] | null;
    const name = Array.isArray(profile) ? profile[0]?.full_name : profile?.full_name;
    const groupId = e.group_id as string;
    const arr = membersByGroup.get(groupId) ?? [];
    arr.push({ id: e.student_id as string, name: name || "" });
    membersByGroup.set(groupId, arr);
  }

  return groups.map((g) => {
    const members = membersByGroup.get(g.id) ?? [];
    return { ...g, enrolledCount: members.length, enrolledNames: members.map((m) => m.name), enrolledMembers: members };
  });
}

export async function listAllGroupsForStudents(supabase: SupabaseClient): Promise<GroupWithMembers[]> {
  const { data } = await supabase
    .from("group_sessions")
    .select("*, teachers(name)")
    .order("created_at", { ascending: false });

  const rows = (data ?? []).map((row) => {
    const teacher = row.teachers as unknown as { name: string } | { name: string }[] | null;
    const teacherName = Array.isArray(teacher) ? teacher[0]?.name : teacher?.name;
    return { ...(row as GroupSessionRow), teacherName: teacherName ?? "" };
  });
  const [groups, seats] = await Promise.all([attachMembers(supabase, rows), getGroupSeats(supabase)]);
  return seats ? groups.map((g) => ({ ...g, enrolledCount: seats.get(g.id) ?? 0 })) : groups;
}

export async function listTeacherGroups(supabase: SupabaseClient, teacherId: string): Promise<GroupWithMembers[]> {
  const { data } = await supabase
    .from("group_sessions")
    .select("*")
    .eq("teacher_id", teacherId)
    .order("created_at", { ascending: false });

  const rows = ((data ?? []) as GroupSessionRow[]).map((r) => ({ ...r, teacherName: "" }));
  return attachMembers(supabase, rows);
}

export async function createGroup(
  supabase: SupabaseClient,
  params: {
    teacherId: string;
    title: string;
    titleEn: string;
    programSlug: string;
    courseSlug?: string;
    days: number[];
    season: CircleSeason | null;
    sessionTime: string;
    capacity: number;
  }
): Promise<boolean> {
  const dates = params.season ? seasonDates(params.season) : null;
  const { error } = await supabase.from("group_sessions").insert({
    teacher_id: params.teacherId,
    title: params.title,
    title_en: params.titleEn || null,
    program_slug: params.programSlug || null,
    course_slug: params.courseSlug || null,
    day_of_week: params.days[0],
    // Only sent when used, so an ordinary circle needs nothing from 0037.
    ...(params.days.length > 1 ? { days_of_week: params.days } : {}),
    ...(dates ? { season: params.season, starts_on: dates.startsOn, ends_on: dates.endsOn } : {}),
    session_time: params.sessionTime,
    capacity: params.capacity,
  });
  return !error;
}

export async function deleteGroup(supabase: SupabaseClient, id: string): Promise<boolean> {
  const { error } = await supabase.from("group_sessions").delete().eq("id", id);
  return !error;
}

export async function joinGroup(supabase: SupabaseClient, groupId: string, studentId: string): Promise<boolean> {
  const { error } = await supabase.from("group_enrollments").insert({ group_id: groupId, student_id: studentId });
  return !error;
}

export async function leaveGroup(supabase: SupabaseClient, groupId: string, studentId: string): Promise<boolean> {
  const { error } = await supabase.from("group_enrollments").delete().eq("group_id", groupId).eq("student_id", studentId);
  return !error;
}

export async function listMyGroupEnrollmentIds(supabase: SupabaseClient, studentId: string): Promise<Set<string>> {
  const { data } = await supabase.from("group_enrollments").select("group_id").eq("student_id", studentId);
  return new Set((data ?? []).map((r) => r.group_id as string));
}

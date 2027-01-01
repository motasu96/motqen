import { supabase } from "./supabase";
import { getTeacherRatings, RatingSummary } from "./staff/ratings";

export type Teacher = {
  id: string;
  slug: string;
  name: string;
  title: string;
  bio: string;
  avatarUrl: string;
  gender: "male" | "female";
  availableTimes: string[];
  stats: {
    students: number;
    yearsExperience: number;
    completedSessions: number;
    // Average of the students' reviews; null while there are none.
    rating: number | null;
    reviewsCount: number;
  };
  specialties: string[];
};

type TeacherRow = {
  id: string;
  slug: string;
  name: string;
  title: string | null;
  bio: string | null;
  avatar_url: string | null;
  gender: "male" | "female";
  specialties: string[];
  available_times: string[] | null;
  years_experience: number;
  students_count: number;
  completed_sessions: number;
  status: "active" | "suspended";
};

function mapTeacherRow(row: TeacherRow, rating?: RatingSummary): Teacher {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    title: row.title ?? "",
    bio: row.bio ?? "",
    avatarUrl: row.avatar_url ?? "",
    gender: row.gender,
    availableTimes: row.available_times ?? [],
    stats: {
      students: row.students_count,
      yearsExperience: row.years_experience,
      completedSessions: row.completed_sessions,
      rating: rating?.average ?? null,
      reviewsCount: rating?.count ?? 0,
    },
    specialties: row.specialties ?? [],
  };
}

export async function getTeacherAvailableTimes(teacherId: string): Promise<string[]> {
  const { data } = await supabase.from("teachers").select("available_times").eq("id", teacherId).maybeSingle();
  return (data?.available_times as string[] | null) ?? [];
}

// The WhatsApp number a teacher chose to share for private-lesson pricing
// (web migration 0030). RLS only reveals it to a student with a confirmed
// booking with this teacher or who chose them at signup — otherwise null.
export async function getTeacherWhatsApp(teacherId: string): Promise<string | null> {
  const { data } = await supabase.from("teacher_contacts").select("whatsapp").eq("teacher_id", teacherId).maybeSingle();
  return (data?.whatsapp as string | undefined) ?? null;
}

// Same as getTeacherWhatsApp, for several teachers at once. Teachers who
// haven't shared a number — or whose number RLS hides — are simply absent.
export async function getTeacherWhatsApps(teacherIds: string[]): Promise<Map<string, string>> {
  if (teacherIds.length === 0) return new Map();
  const { data } = await supabase.from("teacher_contacts").select("teacher_id, whatsapp").in("teacher_id", teacherIds);
  return new Map((data ?? []).map((r) => [r.teacher_id as string, r.whatsapp as string]));
}

export async function getActiveTeachers(): Promise<Teacher[]> {
  const [{ data }, ratings] = await Promise.all([
    supabase.from("teachers").select("*").eq("status", "active").order("created_at"),
    getTeacherRatings(supabase),
  ]);
  return (data ?? []).map((row) => mapTeacherRow(row as TeacherRow, ratings.get(row.id as string)));
}

export async function getTeacherBySlug(slug: string): Promise<Teacher | null> {
  const { data } = await supabase.from("teachers").select("*").eq("slug", slug).eq("status", "active").single();
  if (!data) return null;
  const ratings = await getTeacherRatings(supabase, [data.id as string]);
  return mapTeacherRow(data as TeacherRow, ratings.get(data.id as string));
}

export async function getStudentPrimaryTeacher(
  studentId: string
): Promise<{ id: string; name: string; availableTimes: string[] } | null> {
  const { data } = await supabase
    .from("bookings")
    .select("teachers(id, name, available_times)")
    .eq("student_id", studentId)
    .eq("status", "confirmed")
    .order("session_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  type TeacherInfo = { id: string; name: string; available_times: string[] | null };
  const teacher = data.teachers as unknown as TeacherInfo | TeacherInfo[] | null;
  const t = Array.isArray(teacher) ? teacher[0] : teacher;
  return t ? { id: t.id, name: t.name, availableTimes: t.available_times ?? [] } : null;
}

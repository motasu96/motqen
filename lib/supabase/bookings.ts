import { SupabaseClient } from "@supabase/supabase-js";
import { normalizeTimeSlot, platformNow } from "@/lib/timeSlots";

export type BookingRow = {
  id: string;
  student_id: string;
  teacher_id: string;
  session_date: string;
  session_time: string;
  status: "confirmed" | "cancelled";
  created_at: string;
};

export type UpcomingBooking = {
  id: string;
  date: string;
  time: string;
  teacherId: string;
  teacherName: string;
};

export async function getTakenSlots(
  supabase: SupabaseClient,
  teacherId: string,
  fromDate: string,
  toDate: string
): Promise<Set<string>> {
  // Row Level Security hides other students' bookings, so the taken hours come
  // from a function that returns only those (migration 0035). Until it has been
  // run, fall back to the bookings this user can see.
  const rpc = await supabase.rpc("teacher_taken_slots", { p_teacher_id: teacherId, p_from: fromDate, p_to: toDate });
  let rows = rpc.data as { session_date: string; session_time: string }[] | null;
  if (rpc.error) {
    const { data } = await supabase
      .from("bookings")
      .select("session_date, session_time")
      .eq("teacher_id", teacherId)
      .eq("status", "confirmed")
      .gte("session_date", fromDate)
      .lte("session_date", toDate);
    rows = data;
  }
  return new Set((rows ?? []).map((r) => `${r.session_date}__${normalizeTimeSlot(r.session_time)}`));
}

export async function createBooking(
  supabase: SupabaseClient,
  params: { studentId: string; teacherId: string; date: string; time: string }
): Promise<{ booking: BookingRow | null; error: "slot_taken" | "no_package" | "unknown" | null }> {
  const { data, error } = await supabase
    .from("bookings")
    .insert({
      student_id: params.studentId,
      teacher_id: params.teacherId,
      session_date: params.date,
      session_time: normalizeTimeSlot(params.time),
    })
    .select("*")
    .single();

  if (error) {
    // Postgres unique_violation
    if (error.code === "23505") return { booking: null, error: "slot_taken" };
    // Raised by the booking trigger when the student has neither a free
    // trial lesson nor a lesson left in an active package (migration 0034).
    if (error.message?.includes("NO_ACTIVE_PACKAGE")) return { booking: null, error: "no_package" };
    return { booking: null, error: "unknown" };
  }
  return { booking: data as BookingRow, error: null };
}

export async function listUpcomingBookings(supabase: SupabaseClient, studentId: string): Promise<UpcomingBooking[]> {
  const today = platformNow().iso;
  const { data } = await supabase
    .from("bookings")
    .select("id, session_date, session_time, teacher_id, teachers(name)")
    .eq("student_id", studentId)
    .eq("status", "confirmed")
    .gte("session_date", today)
    .order("session_date", { ascending: true })
    .order("session_time", { ascending: true });

  return (data ?? []).map((row) => {
    const teacher = row.teachers as unknown as { name: string } | { name: string }[] | null;
    const teacherName = Array.isArray(teacher) ? teacher[0]?.name : teacher?.name;
    return {
      id: row.id as string,
      date: row.session_date as string,
      time: normalizeTimeSlot(row.session_time as string),
      teacherId: row.teacher_id as string,
      teacherName: teacherName ?? "",
    };
  });
}

// Which of these bookings were charged neither to a package nor to the free
// trial, so still need the "contact us for the price" step. Before migration
// 0034 there are no packages and that is all of them.
export async function listUnchargedBookingIds(supabase: SupabaseClient, ids: string[]): Promise<string[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select("id")
    .in("id", ids)
    .is("student_package_id", null)
    .eq("is_trial", false);
  return error ? ids : (data ?? []).map((b) => b.id as string);
}

export async function cancelBooking(supabase: SupabaseClient, bookingId: string): Promise<boolean> {
  const { error } = await supabase.from("bookings").update({ status: "cancelled" }).eq("id", bookingId);
  return !error;
}

export type TeacherBooking = {
  id: string;
  date: string;
  time: string;
  studentId: string;
  studentName: string;
};

// All of a teacher's confirmed bookings (both upcoming and past), used to
// build "join now" and "log this session" lists on the teacher dashboard.
export async function listTeacherBookings(supabase: SupabaseClient, teacherId: string): Promise<TeacherBooking[]> {
  const { data } = await supabase
    .from("bookings")
    .select("id, session_date, session_time, student_id, profiles(full_name)")
    .eq("teacher_id", teacherId)
    .eq("status", "confirmed")
    .order("session_date", { ascending: true })
    .order("session_time", { ascending: true });

  return (data ?? []).map((row) => {
    const profile = row.profiles as unknown as { full_name: string | null } | { full_name: string | null }[] | null;
    const studentName = Array.isArray(profile) ? profile[0]?.full_name : profile?.full_name;
    return {
      id: row.id as string,
      date: row.session_date as string,
      time: normalizeTimeSlot(row.session_time as string),
      studentId: row.student_id as string,
      studentName: studentName || "",
    };
  });
}

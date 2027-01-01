import { supabase } from "./supabase";
import { normalizeTimeSlot } from "./timeSlots";

export type BookingRow = {
  id: string;
  student_id: string;
  teacher_id: string;
  session_date: string;
  session_time: string;
  status: "confirmed" | "cancelled";
  created_at: string;
};

// Every confirmed slot already taken for this teacher in the given date
// range, keyed "date__time" — used to grey out unavailable slots before the
// student even tries to pick one.
export async function getTakenSlots(teacherId: string, fromDate: string, toDate: string): Promise<Set<string>> {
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

// "slot_taken" means someone else grabbed the same slot between the student
// picking it and confirming the hold — the table's unique constraint on
// (teacher_id, session_date, session_time) is what actually prevents the
// double-booking; this just reports it back cleanly.
export async function createBooking(params: {
  studentId: string;
  teacherId: string;
  date: string;
  time: string;
}): Promise<{ booking: BookingRow | null; error: "slot_taken" | "no_package" | "unknown" | null }> {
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
    if (error.code === "23505") return { booking: null, error: "slot_taken" };
    if (error.message?.includes("NO_ACTIVE_PACKAGE")) return { booking: null, error: "no_package" };
    return { booking: null, error: "unknown" };
  }
  return { booking: data as BookingRow, error: null };
}

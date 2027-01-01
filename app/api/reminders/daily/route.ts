import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildDailyReminderEmail, ReminderLesson } from "@/lib/emails/dailyReminderEmail";
import { reminderToken } from "@/lib/reminders";
import { formatTimeSlot, normalizeTimeSlot, platformNow } from "@/lib/timeSlots";

const SITE_URL = "https://www.motqen.site";
const BATCH_SIZE = 100; // Resend's limit per call

export const maxDuration = 60;

const first = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

// Runs every morning (vercel.json) and emails each student the lessons and
// circles they have that day, Gaza time. Vercel sends CRON_SECRET with the
// call; until that variable is set nothing is ever sent.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Not configured" }, { status: 501 });
  }

  const supabase = createAdminClient();
  const today = platformNow().iso;
  // Saturday = 0, as in group_sessions.
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 1) % 7;

  const [bookings, groups, sent] = await Promise.all([
    supabase.from("bookings").select("student_id, session_time, teachers(name)").eq("session_date", today).eq("status", "confirmed"),
    supabase
      .from("group_sessions")
      .select("title, session_time, starts_on, ends_on, teachers(name), group_enrollments(student_id)")
      .contains("days_of_week", [weekday]),
    supabase.from("reminder_log").select("student_id").eq("day", today),
  ]);
  const failed = bookings.error ?? groups.error ?? sent.error;
  if (failed) {
    console.error("reminders/daily: could not read today's lessons", failed);
    return NextResponse.json({ error: "Could not read lessons" }, { status: 502 });
  }

  const lessonsByStudent = new Map<string, ReminderLesson[]>();
  const add = (studentId: string, lesson: ReminderLesson) =>
    lessonsByStudent.set(studentId, [...(lessonsByStudent.get(studentId) ?? []), lesson]);
  const teacherName = (row: { teachers: unknown }) => first(row.teachers as { name: string } | { name: string }[] | null)?.name ?? "";

  for (const b of bookings.data ?? []) {
    add(b.student_id as string, { time: normalizeTimeSlot(b.session_time as string), title: "حصة فردية", teacherName: teacherName(b) });
  }
  for (const g of groups.data ?? []) {
    if ((g.starts_on && g.starts_on > today) || (g.ends_on && g.ends_on < today)) continue;
    for (const e of (g.group_enrollments ?? []) as { student_id: string }[]) {
      add(e.student_id, { time: normalizeTimeSlot(g.session_time as string), title: g.title as string, teacherName: teacherName(g) });
    }
  }
  for (const s of sent.data ?? []) lessonsByStudent.delete(s.student_id as string);
  if (lessonsByStudent.size === 0) return NextResponse.json({ ok: true, sent: 0 });

  const { data: students, error: studentsError } = await supabase
    .from("students")
    .select("id, email, profiles(full_name)")
    .in("id", Array.from(lessonsByStudent.keys()))
    .eq("email_reminders", true)
    .not("email", "is", null);
  if (studentsError) {
    console.error("reminders/daily: could not read students", studentsError);
    return NextResponse.json({ error: "Could not read students" }, { status: 502 });
  }

  const messages = (students ?? []).map((s) => {
    const id = s.id as string;
    const preferencesUrl = `${SITE_URL}/api/reminders/preferences?s=${id}&t=${reminderToken(id, secret)}`;
    const { subject, html, text } = buildDailyReminderEmail({
      name: first(s.profiles as { full_name: string | null } | { full_name: string | null }[] | null)?.full_name ?? "",
      lessons: (lessonsByStudent.get(id) ?? [])
        .sort((a, b) => a.time.localeCompare(b.time))
        .map((l) => ({ ...l, time: formatTimeSlot(l.time, "ar") })),
      preferencesUrl,
    });
    return {
      id,
      email: {
        from: "متقن | Motqen <info@motqen.site>",
        to: s.email as string,
        subject,
        html,
        text,
        headers: { "List-Unsubscribe": `<${preferencesUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      },
    };
  });

  const resend = new Resend(apiKey);
  let count = 0;
  for (let i = 0; i < messages.length; i += BATCH_SIZE) {
    const batch = messages.slice(i, i + BATCH_SIZE);
    const { error } = await resend.batch.send(batch.map((m) => m.email));
    if (error) {
      console.error("reminders/daily: batch failed", error);
      return NextResponse.json({ error: "Could not send every reminder", sent: count }, { status: 502 });
    }
    count += batch.length;
    await supabase.from("reminder_log").upsert(batch.map((m) => ({ day: today, student_id: m.id })));
  }
  return NextResponse.json({ ok: true, sent: count });
}

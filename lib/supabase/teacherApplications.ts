import { SupabaseClient } from "@supabase/supabase-js";
import { specialtiesInEnglish } from "../specialties";
import { generateUniqueSlug } from "./teachers";

export type TeacherApplication = {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  gender: "male" | "female";
  specialties: string[];
  years_experience: number | null;
  ijazah: string | null;
  bio: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  photo_url: string | null;
  certificate_path: string | null;
};

export async function listPendingApplications(supabase: SupabaseClient): Promise<TeacherApplication[]> {
  const { data } = await supabase
    .from("teacher_applications")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  return (data as TeacherApplication[]) ?? [];
}

// "no_login": the teacher was added, but without a working login or the email
// that leads to it. "email_in_use": the same, because that address already
// has a student's account.
export type ApprovalResult = "ok" | "failed" | "no_login" | "email_in_use";

// Approves an application: creates the public teacher row, marks the
// application approved, then creates the real account (email + password-setup
// link) server-side and reports how that went.
export async function approveApplication(supabase: SupabaseClient, app: TeacherApplication): Promise<ApprovalResult> {
  const slug = await generateUniqueSlug(supabase, app.full_name);

  const { data: inserted, error: insertError } = await supabase
    .from("teachers")
    .insert({
      slug,
      name: app.full_name,
      gender: app.gender,
      specialties: app.specialties,
      specialties_en: specialtiesInEnglish(app.specialties),
      years_experience: app.years_experience ?? 0,
      bio: app.bio,
      avatar_url: app.photo_url,
      application_id: app.id,
      status: "active",
    })
    .select("id")
    .single();

  if (insertError || !inserted) return "failed";

  await supabase
    .from("teacher_applications")
    .update({ status: "approved", reviewed_at: new Date().toISOString() })
    .eq("id", app.id);

  try {
    const res = await fetch("/api/teacher-account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teacherRowId: inserted.id, name: app.full_name, email: app.email, phone: app.phone, slug }),
    });
    const body = await res.json().catch(() => null);
    if (res.ok) return body?.emailSent ? "ok" : "no_login";
    return body?.reason === "email_in_use" ? "email_in_use" : "no_login";
  } catch {
    return "no_login";
  }
}

export async function rejectApplication(supabase: SupabaseClient, app: TeacherApplication): Promise<boolean> {
  const { error } = await supabase
    .from("teacher_applications")
    .update({ status: "rejected", reviewed_at: new Date().toISOString() })
    .eq("id", app.id);
  return !error;
}

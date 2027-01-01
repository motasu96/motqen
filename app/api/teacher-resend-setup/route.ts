import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { buildTeacherApprovedEmail } from "@/lib/emails/teacherApprovedEmail";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/requireAdmin";
import { createAccountSetupLink } from "@/lib/supabase/accountSetup";
import { getOrCreateTeacherLogin } from "@/lib/supabase/teacherLogin";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SITE_URL = "https://www.motqen.site";

// Lets an admin (re)send a teacher's account-setup email — e.g. the first
// one was lost, or account creation silently failed at approval time and
// the teacher row was left with no linked auth user. In the latter case
// this route creates the missing account (using the email/phone from the
// original application) before sending, so the button is self-healing.
export async function POST(req: NextRequest) {
  const hasSupabase = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!hasSupabase) {
    return NextResponse.json({ error: "Supabase is not configured" }, { status: 501 });
  }

  // Runs with the service-role key, so only a signed-in admin may call it.
  const denied = await requireAdmin(req);
  if (denied) return denied;

  let payload: { teacherRowId?: unknown };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const teacherRowId = typeof payload.teacherRowId === "string" ? payload.teacherRowId : "";
  if (!teacherRowId || !UUID_RE.test(teacherRowId)) {
    return NextResponse.json({ error: "Required fields are missing" }, { status: 400 });
  }

  const supabase = createAdminClient();

  const { data: teacher, error: teacherError } = await supabase
    .from("teachers")
    .select("id, name, slug, profile_id, application_id")
    .eq("id", teacherRowId)
    .single();

  if (teacherError || !teacher) {
    console.error("[teacher-resend-setup] teacher lookup failed", { teacherRowId, teacherError });
    return NextResponse.json({ error: "Teacher not found", reason: "no_teacher" }, { status: 404 });
  }

  let profileId = teacher.profile_id as string | null;
  let email: string | null = null;

  if (profileId) {
    const { data: userData, error: userError } = await supabase.auth.admin.getUserById(profileId);
    if (userError || !userData.user?.email) {
      console.error("[teacher-resend-setup] getUserById failed", { profileId, userError });
      return NextResponse.json({ error: userError?.message ?? "Failed to look up account email", reason: "lookup" }, { status: 502 });
    }
    email = userData.user.email;
  } else {
    // No account linked yet (likely a silent failure at approval time). Look
    // up the original application to recover the email/phone and create one now.
    if (!teacher.application_id) {
      console.error("[teacher-resend-setup] no profile_id and no application_id", { teacherRowId });
      return NextResponse.json({ error: "No account or application found for this teacher", reason: "no_email" }, { status: 404 });
    }
    const { data: application, error: applicationError } = await supabase
      .from("teacher_applications")
      .select("email, phone")
      .eq("id", teacher.application_id)
      .single();
    if (applicationError || !application?.email) {
      console.error("[teacher-resend-setup] application lookup failed", { applicationId: teacher.application_id, applicationError });
      return NextResponse.json({ error: "No account or application found for this teacher", reason: "no_email" }, { status: 404 });
    }

    const login = await getOrCreateTeacherLogin(supabase, {
      email: application.email,
      name: teacher.name,
      phone: application.phone,
    });
    if ("error" in login) {
      console.error("[teacher-resend-setup] no login", { teacherRowId, error: login.error });
      return NextResponse.json({ error: login.error, reason: login.reason }, { status: login.reason === "email_in_use" ? 409 : 502 });
    }
    profileId = login.id;

    const { error: linkError } = await supabase.from("teachers").update({ profile_id: profileId }).eq("id", teacherRowId);
    if (linkError) {
      console.error("[teacher-resend-setup] linking profile_id failed", { teacherRowId, profileId, linkError });
      return NextResponse.json({ error: linkError.message, reason: "link_profile" }, { status: 502 });
    }
    email = application.email;
  }

  if (!email) {
    console.error("[teacher-resend-setup] no email resolved", { teacherRowId });
    return NextResponse.json({ error: "No account or application found for this teacher", reason: "no_email" }, { status: 404 });
  }

  if (!profileId) {
    console.error("[teacher-resend-setup] profileId unexpectedly missing", { teacherRowId });
    return NextResponse.json({ error: "No account found for this teacher", reason: "no_email" }, { status: 404 });
  }

  const setupLink = await createAccountSetupLink(supabase, profileId, SITE_URL);
  if ("error" in setupLink) {
    console.error("[teacher-resend-setup] createAccountSetupLink failed", { email, error: setupLink.error });
    return NextResponse.json({ error: setupLink.error, reason: "link" }, { status: 502 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("[teacher-resend-setup] RESEND_API_KEY missing");
    return NextResponse.json({ error: "Email sending is not configured", reason: "no_resend_key" }, { status: 501 });
  }

  const resend = new Resend(apiKey);
  const { subject, html } = buildTeacherApprovedEmail({
    name: teacher.name,
    profileUrl: `${SITE_URL}/teachers/${teacher.slug}`,
    setupLink: setupLink.link,
  });

  try {
    const sendResult = await resend.emails.send({ from: "متقن | Motqen <info@motqen.site>", to: email, subject, html });
    if (sendResult.error) {
      console.error("[teacher-resend-setup] resend.emails.send returned error", sendResult.error);
      return NextResponse.json({ error: sendResult.error.message, reason: "send" }, { status: 502 });
    }
  } catch (err) {
    console.error("[teacher-resend-setup] resend.emails.send threw", err);
    return NextResponse.json({ error: "Failed to send email", reason: "send" }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}

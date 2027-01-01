import { SupabaseClient } from "@supabase/supabase-js";

// Finds an existing auth user by email. The admin SDK has no direct
// getUserByEmail, so this pages through listUsers (fine at our user counts).
async function findUserIdByEmail(admin: SupabaseClient, email: string): Promise<string | null> {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data?.users?.length) return null;
    const match = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (match) return match.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

export type TeacherLogin = { id: string } | { error: string; reason: "email_in_use" | "create" };

// Creates the teacher's login, or reuses one left by an earlier attempt.
// An address that already belongs to a student (or an admin) is refused: the
// account would open the wrong dashboard, and turning it into a teacher's
// would take the person's own account away from them.
export async function getOrCreateTeacherLogin(
  admin: SupabaseClient,
  { email, name, phone }: { email: string; name: string; phone: string | null }
): Promise<TeacherLogin> {
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    password: crypto.randomUUID(),
    // app_metadata can only be set server-side; the signup trigger trusts it
    // for the role (migration 0032). user_metadata keeps role only so the
    // pre-0032 trigger still works until that migration is applied.
    app_metadata: { role: "teacher" },
    user_metadata: { role: "teacher", full_name: name, phone },
  });
  if (created?.user) return { id: created.user.id };

  const existingId = await findUserIdByEmail(admin, email);
  if (!existingId) return { error: error?.message ?? "Failed to create account", reason: "create" };

  const { data: profile } = await admin.from("profiles").select("role").eq("id", existingId).maybeSingle();
  if (profile?.role !== "teacher") return { error: "This email belongs to another account", reason: "email_in_use" };
  return { id: existingId };
}

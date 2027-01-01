import { SupabaseClient } from "@supabase/supabase-js";

// Google Meet and Zoom links teachers hold their lessons on (migration 0036).

// Cleans up what a teacher pastes ("meet.google.com/abc-defg-hij" works too).
// Returns null for anything that isn't a Meet or Zoom link; the database
// enforces the same rule.
export function normalizeMeetingUrl(input: string): string | null {
  const text = input.trim();
  const url = /^https?:\/\//i.test(text) ? text.replace(/^http:/i, "https:") : `https://${text}`;
  return /^https:\/\/(meet\.google\.com|([a-z0-9-]+\.)*zoom\.(us|com))\/\S+$/i.test(url) && url.length <= 500 ? url : null;
}

export function meetingProvider(url: string): string {
  return /^https:\/\/meet\.google\.com\//i.test(url) ? "Google Meet" : "Zoom";
}

// The link for a lesson room, or null when its teacher hasn't saved one (or
// the caller doesn't belong in it), in which case the built-in room is used.
export async function getLessonMeetingUrl(supabase: SupabaseClient, room: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("lesson_meeting_url", { p_room: room });
  return error ? null : ((data as string | null) ?? null);
}

export async function getMyMeetingUrl(supabase: SupabaseClient, teacherId: string): Promise<string | null> {
  const { data } = await supabase.from("teacher_meeting_links").select("url").eq("teacher_id", teacherId).maybeSingle();
  return (data?.url as string | undefined) ?? null;
}

export async function updateMyMeetingUrl(supabase: SupabaseClient, teacherId: string, url: string | null): Promise<boolean> {
  const { error } = url
    ? await supabase.from("teacher_meeting_links").upsert({ teacher_id: teacherId, url, updated_at: new Date().toISOString() })
    : await supabase.from("teacher_meeting_links").delete().eq("teacher_id", teacherId);
  return !error;
}

export async function getGroupMeetingUrls(supabase: SupabaseClient, groupIds: string[]): Promise<Map<string, string>> {
  if (groupIds.length === 0) return new Map();
  const { data } = await supabase.from("group_meeting_links").select("group_id, url").in("group_id", groupIds);
  return new Map((data ?? []).map((r) => [r.group_id as string, r.url as string]));
}

export async function updateGroupMeetingUrl(supabase: SupabaseClient, groupId: string, url: string | null): Promise<boolean> {
  const { error } = url
    ? await supabase.from("group_meeting_links").upsert({ group_id: groupId, url, updated_at: new Date().toISOString() })
    : await supabase.from("group_meeting_links").delete().eq("group_id", groupId);
  return !error;
}

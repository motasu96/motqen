import { createHmac, timingSafeEqual } from "crypto";

// The link in a reminder that turns reminders off works without signing in, so
// it carries a signature only the server can make.
export function reminderToken(studentId: string, secret: string): string {
  return createHmac("sha256", secret).update(`reminders:${studentId}`).digest("base64url");
}

export function isValidReminderToken(studentId: string, token: string, secret: string): boolean {
  const expected = Buffer.from(reminderToken(studentId, secret));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// Parts of the platform that are switched off for now, not deleted.

// Homework: with a small team, what to prepare goes in the lesson's notes.
// Set to true (web and app) to bring its pages and cards back.
export const HOMEWORK_ENABLED: boolean = false;

// Women and girls wait until women teachers join. Existing accounts are
// unaffected. Set to true (web and app) to open it.
export const FEMALE_SIGNUP_OPEN: boolean = false;

export function isSignupClosed(gender: "male" | "female" | null): boolean {
  return !FEMALE_SIGNUP_OPEN && gender === "female";
}

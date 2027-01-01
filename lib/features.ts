// Parts of the platform that are switched off for now, not deleted.

// Homework: with a small team, what to prepare goes in the lesson's notes.
// Set to true (web and app) to bring its pages and cards back.
export const HOMEWORK_ENABLED: boolean = false;

// Girls wait until women teachers join. Women's own sign-up is unaffected.
export const GIRLS_SIGNUP_OPEN: boolean = false;

export function isGirlSignupClosed(gender: "male" | "female" | null, age: number | null): boolean {
  return !GIRLS_SIGNUP_OPEN && gender === "female" && age !== null && age < 18;
}

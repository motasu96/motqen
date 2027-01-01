// What a teacher can teach. The Arabic label is what the database stores and
// what programs are matched on (PROGRAM_SPECIALTY_MAP in
// lib/supabase/teacherMatching.ts), whatever language the form was filled in.
export const SPECIALTIES = [
  { ar: "حفظ القرآن", en: "Quran Memorization" },
  { ar: "تلاوة وتجويد", en: "Recitation & Tajweed" },
  { ar: "قراءات وإجازة بسند", en: "Qira'at & Ijazah with Sanad" },
  { ar: "تعليم الأطفال", en: "Teaching Children" },
  { ar: "تعليم النساء", en: "Teaching Women" },
] as const;

export const WOMEN_SPECIALTY = "تعليم النساء";

export function specialtiesInEnglish(labels: string[]): string[] {
  return labels.map((label) => SPECIALTIES.find((s) => s.ar === label)?.en ?? label);
}

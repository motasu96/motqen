import { useTranslations } from "next-intl";
import { Teacher } from "@/data/teachers";
import { Rating } from "@/components/ui";

// Stars only once students have actually reviewed the teacher.
export function TeacherRating({ stats }: { stats: Teacher["stats"] }) {
  const t = useTranslations("Teachers");
  if (stats.rating === null) return <span className="text-xs text-ink-soft">{t("noReviewsTitle")}</span>;
  return (
    <div className="flex items-center gap-2">
      <Rating value={stats.rating} />
      <span className="text-xs text-ink-soft">
        {stats.rating} ({stats.reviewsCount})
      </span>
    </div>
  );
}

// One-line summary for the teacher cards; a zero is left out rather than
// advertised as "0+ students".
export function TeacherSummary({ stats }: { stats: Teacher["stats"] }) {
  const t = useTranslations("Teachers");
  const parts = [
    stats.students > 0 ? `${stats.students} ${t("studentsSuffix")}` : null,
    stats.yearsExperience > 0 ? `${stats.yearsExperience} ${t("yearsSuffix")}` : null,
  ].filter(Boolean);
  return parts.length > 0 ? <span className="text-xs text-ink-soft">{parts.join(" · ")}</span> : null;
}

export function TeacherStatTiles({ stats }: { stats: Teacher["stats"] }) {
  const t = useTranslations("Teachers");
  const tiles = [
    { value: stats.students, label: t("statStudents") },
    { value: stats.yearsExperience, label: t("statYears") },
    { value: stats.completedSessions, label: t("statSessions") },
  ].filter((tile) => tile.value > 0);
  if (tiles.length === 0) return null;
  return (
    <div className="flex w-full flex-wrap justify-center gap-x-8 gap-y-4 border-t border-line pt-5 text-center">
      {tiles.map((tile) => (
        <div key={tile.label}>
          <div className="text-lg font-extrabold text-gold-dark">{tile.value}</div>
          <div className="text-xs text-ink-soft">{tile.label}</div>
        </div>
      ))}
    </div>
  );
}

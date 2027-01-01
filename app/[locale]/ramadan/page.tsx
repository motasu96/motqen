import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Breadcrumb, Eyebrow } from "@/components/ui";
import LocalTime from "@/components/dashboard/LocalTime";
import { IconAward, IconCalendar, IconFamily, IconQuran } from "@/components/icons";
import { createClient } from "@/lib/supabase/server";
import { CircleSeason, RAMADAN } from "@/lib/ramadan";
import { formatTimeSlot } from "@/lib/timeSlots";

// Circles and seats change through the day.
export const dynamic = "force-dynamic";

type Circle = {
  id: string;
  title: string;
  title_en: string | null;
  season: CircleSeason;
  teacher_name: string;
  teacher_name_en: string | null;
  days_of_week: number[];
  session_time: string;
  starts_on: string | null;
  ends_on: string | null;
  capacity: number;
  taken: number;
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Ramadan" });
  return { title: t("metaTitle"), description: t("metaDescription") };
}

async function loadCircles(): Promise<Circle[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [];
  try {
    const { data } = await (await createClient()).rpc("ramadan_circles");
    return (data as Circle[] | null) ?? [];
  } catch {
    return [];
  }
}

export default async function RamadanPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tNav, tc, circles] = await Promise.all([
    getTranslations("Ramadan"),
    getTranslations("Nav"),
    getTranslations("Dashboard.common"),
    loadCircles(),
  ]);
  const dayLabels = tc.raw("weekDaysSaturdayFirst") as string[];
  const day = (iso: string) =>
    new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : "en", { day: "numeric", month: "long", timeZone: "UTC" }).format(
      new Date(`${iso}T00:00:00Z`)
    );
  const STEPS = [
    { icon: IconFamily, title: t("step1Title"), desc: t("step1Desc") },
    { icon: IconQuran, title: t("step2Title"), desc: t("step2Desc") },
    { icon: IconAward, title: t("step3Title"), desc: t("step3Desc") },
  ];

  return (
    <div className="container-page section">
      <Breadcrumb items={[{ label: tNav("home"), href: "/" }, { label: t("nav") }]} />

      <div className="mx-auto mt-8 flex max-w-2xl flex-col items-center gap-4 text-center">
        <Eyebrow>{t("eyebrow", { year: String(RAMADAN.season) })}</Eyebrow>
        <h1 className="text-3xl font-extrabold text-ink sm:text-4xl">{t("title")}</h1>
        <p className="leading-loose text-ink-soft">{t("intro")}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/signup" className="btn-primary">
            {t("signupCta")}
          </Link>
          <Link href="/dashboard/student/ramadan" className="btn-outline">
            {t("dashboardCta")}
          </Link>
        </div>
      </div>

      <h2 className="mt-14 text-xl font-extrabold text-ink">{t("howTitle")}</h2>
      <ol className="mt-4 grid gap-4 sm:grid-cols-3">
        {STEPS.map((s) => (
          <li key={s.title} className="card flex flex-col gap-2 p-6">
            <s.icon className="h-7 w-7 text-gold-dark" aria-hidden="true" />
            <h3 className="font-extrabold text-ink">{s.title}</h3>
            <p className="text-sm leading-relaxed text-ink-soft">{s.desc}</p>
          </li>
        ))}
      </ol>

      <h2 className="mt-14 text-xl font-extrabold text-ink">{t("circlesTitle")}</h2>
      {circles.length === 0 ? (
        <p className="card mt-4 p-6 text-sm text-ink-soft">{t("noCircles")}</p>
      ) : (
        <>
          <p className="mt-1 text-xs text-ink-soft">{tc("gazaTimeNote")}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {circles.map((c) => {
              const left = Math.max(0, c.capacity - c.taken);
              return (
                <div key={c.id} className="card flex flex-col gap-2 p-6">
                  <span className="badge w-fit">{t(c.season === "last_ten" ? "lastTen" : "circle")}</span>
                  <h3 className="text-base font-extrabold text-ink">{locale === "en" && c.title_en ? c.title_en : c.title}</h3>
                  <p className="text-sm text-ink-soft">
                    {t("with", { teacher: locale === "en" && c.teacher_name_en ? c.teacher_name_en : c.teacher_name })}
                  </p>
                  <p className="flex items-start gap-2 text-sm text-ink-soft">
                    <IconCalendar className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                    <span>
                      {c.days_of_week.map((d) => dayLabels[d]).join("، ")} · {formatTimeSlot(c.session_time, locale)}{" "}
                      <LocalTime date={c.starts_on ?? undefined} time={c.session_time} />
                    </span>
                  </p>
                  {c.starts_on && c.ends_on && (
                    <p className="text-xs text-ink-soft">{t("from", { start: day(c.starts_on), end: day(c.ends_on) })}</p>
                  )}
                  <span className="mt-auto pt-2 text-xs font-bold text-gold-dark">
                    {left === 0 ? tc("full") : tc("spotsLeft", { count: left })}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
      <p className="mt-6 text-xs text-ink-soft">{t("startNote")}</p>
    </div>
  );
}

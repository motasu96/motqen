import Image from "next/image";
import { createClient } from "@supabase/supabase-js";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { openPrograms } from "@/data/programs";
import ProgramCard from "@/components/ProgramCard";
import QuranTicker from "@/components/QuranTicker";
import { SectionHeading } from "@/components/ui";
import { localize } from "@/lib/localize";
import { getActiveTeachers } from "@/lib/supabase/teachers";

// Rebuilt daily so the Ramadan strip goes away on its own and new teachers
// show up.
export const revalidate = 86400;

// Ijazah is the one program left to the programs page.
const HOME_PROGRAMS = openPrograms.filter((p) => p.slug !== "qiraat-ashr").slice(0, 4);

// Only teachers with a photo and a bio. Read without cookies, so the page
// stays static.
async function loadTeachers() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  try {
    const teachers = await getActiveTeachers(createClient(url, key, { auth: { persistSession: false } }));
    return teachers.filter((t) => t.avatarUrl !== "/icon.png" && t.bio).slice(0, 3);
  } catch {
    return [];
  }
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Home");
  const teachers = await loadTeachers();

  const FACTS = [
    { title: t("fact1Title"), desc: t("fact1Desc") },
    { title: t("fact2Title"), desc: t("fact2Desc") },
    { title: t("fact3Title"), desc: t("fact3Desc") },
  ];
  const STEPS = [
    { title: t("step1Title"), desc: t("step1Desc") },
    { title: t("step2Title"), desc: t("step2Desc") },
    { title: t("step3Title"), desc: t("step3Desc") },
  ];
  const number = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en");

  return (
    <>
      {/* Verses and hadiths */}
      <section className="border-b border-line bg-card">
        <QuranTicker />
      </section>

      {/* Hero */}
      <section className="bg-soft">
        <div className="container-page grid items-end gap-8 pt-10 md:grid-cols-[5fr_6fr] md:gap-8 md:pt-12 lg:grid-cols-[4fr_6fr] lg:pt-14">
          <div className="self-center md:pb-12 lg:pb-14">
            <h1
              className={`font-bold text-ink ${
                locale === "en"
                  ? "text-4xl leading-tight lg:text-5xl lg:leading-tight"
                  : "text-[44px] leading-[1.3] lg:text-6xl lg:leading-[1.3] xl:text-7xl xl:leading-[1.3]"
              }`}
            >
              {t("titleLine1")}
              <br />
              {t("titleLine2")}
            </h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink-soft lg:text-xl lg:leading-relaxed">{t("description")}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Link href="/signup" className="btn-primary px-8 py-3.5 text-lg">
                {t("ctaStart")}
              </Link>
              <Link href="/programs" className="border-b-2 border-gold pb-0.5 text-lg font-semibold text-ink hover:text-gold-dark">
                {t("ctaExplore")}
              </Link>
            </div>
          </div>

          <Image
            src="/images/hero-illustration-new.png"
            alt={t("heroImageAlt")}
            width={2000}
            height={1068}
            priority
            sizes="(min-width: 768px) 700px, 92vw"
            className="h-auto w-full"
          />
        </div>
      </section>

      {/* Facts */}
      <section className="bg-deep">
        <div className="container-page grid divide-y divide-white/15 py-3 text-center md:grid-cols-3 md:divide-y-0 md:py-8">
          {FACTS.map((f) => (
            <div key={f.title} className="px-4 py-4 md:py-1">
              <h2 className="text-xl font-bold text-glow lg:text-2xl">{f.title}</h2>
              <p className="mt-1 text-white/85">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Programs */}
      <section className="section">
        <div className="container-page">
          <SectionHeading align="start" title={t("programsTitle")} desc={t("programsDesc")} />
          <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {HOME_PROGRAMS.map((p) => (
              <ProgramCard key={p.slug} program={p} />
            ))}
          </div>
          <Link href="/programs" className="btn-outline mt-12">
            {t("allPrograms")}
          </Link>
        </div>
      </section>

      {/* How to start */}
      <section className="section bg-soft">
        <div className="container-page">
          <SectionHeading align="start" title={t("howTitle")} />
          <ol className="grid gap-8 md:grid-cols-3 md:gap-10">
            {STEPS.map((s, i) => (
              <li key={s.title} className="border-t-2 border-gold pt-5">
                <span className="text-4xl font-bold text-gold-dark" aria-hidden="true">
                  {number.format(i + 1)}
                </span>
                <h3 className="mt-2 text-2xl font-bold text-ink">{s.title}</h3>
                <p className="mt-1 text-lg text-ink-soft">{s.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Teachers */}
      {teachers.length > 0 && (
        <section className="section">
          <svg width="0" height="0" className="absolute" aria-hidden="true">
            <clipPath id="arch" clipPathUnits="objectBoundingBox">
              <path d="M0 1V.42C0 .25 .2 .17 .36 .1C.43 .07 .48 .035 .5 0C.52 .035 .57 .07 .64 .1C.8 .17 1 .25 1 .42V1Z" />
            </clipPath>
          </svg>
          <div className="container-page">
            <SectionHeading align="start" title={t("teachersTitle")} desc={t("teachersDesc")} />
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {teachers.map((teacher) => {
                const te = localize(teacher, locale);
                return (
                  <Link key={teacher.slug} href={`/teachers/${teacher.slug}`} className="card-interactive flex items-center gap-5 p-6">
                    <span className="arch relative h-28 w-24 shrink-0 bg-soft">
                      <Image src={teacher.avatarUrl} alt="" fill sizes="96px" className="object-cover" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xl font-bold text-ink">{te.name}</span>
                      <span className="block text-gold-dark">{te.title}</span>
                      <span className="mt-1 line-clamp-2 text-ink-soft">{te.bio}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
            <Link href="/teachers" className="btn-outline mt-12">
              {t("allTeachers")}
            </Link>
          </div>
        </section>
      )}

      {/* Quote */}
      <section className="star-pattern bg-deep px-5 py-20 text-center sm:py-24">
        <p className="mx-auto max-w-4xl text-4xl font-bold leading-relaxed text-white sm:text-5xl sm:leading-relaxed">{t("quote")}</p>
        <p className="mt-2 text-lg text-glow">{t("quoteSource")}</p>
        <Link href="/signup" className="btn mt-8 bg-glow px-8 py-3.5 text-lg text-[#2B2117] hover:brightness-105">
          {t("ctaStart")}
        </Link>
      </section>
    </>
  );
}

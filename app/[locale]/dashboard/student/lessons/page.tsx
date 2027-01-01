"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import DashboardShell from "@/components/dashboard/DashboardShell";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import { useStudentNav } from "@/components/dashboard/studentNav";
import { useStudentLogout } from "@/lib/supabase/useStudentLogout";
import { useStudentProfile } from "@/lib/supabase/useStudentProfile";
import { useUpcomingBookings } from "@/lib/supabase/useUpcomingBookings";
import { createClient } from "@/lib/supabase/client";
import { listStudentLessons } from "@/lib/supabase/lessons";
import { listStudentGroupAttendance } from "@/lib/supabase/groupAttendance";
import JoinMeetingButton from "@/components/dashboard/JoinMeetingButton";
import PulseBadge from "@/components/dashboard/PulseBadge";
import { useLiveRooms } from "@/lib/supabase/presence";
import { IconClock } from "@/components/icons";
import { formatTimeSlot } from "@/lib/timeSlots";

type HistoryItem = {
  id: string;
  date: string;
  attended: boolean;
  contextLabel: string;
  from: string | null;
  to: string | null;
  grade: string | null;
  notes: string | null;
};

export default function StudentLessonsPage() {
  const studentNav = useStudentNav();
  const handleLogout = useStudentLogout();
  const { name: studentName, title: studentTitle } = useStudentProfile();
  const locale = useLocale();
  const t = useTranslations("Dashboard.student");
  const tc = useTranslations("Dashboard.common");
  const tStatus = useTranslations("Dashboard.status");
  const { upcoming, ready: upcomingReady } = useUpcomingBookings();
  const liveRooms = useLiveRooms();

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
        setReady(true);
        return;
      }
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) {
        setReady(true);
        return;
      }
      const [lessons, groupAttendance] = await Promise.all([
        listStudentLessons(supabase, user.id),
        listStudentGroupAttendance(supabase, user.id),
      ]);
      if (cancelled) return;

      const lessonItems: HistoryItem[] = lessons.map((l) => ({
        id: `lesson-${l.id}`,
        date: l.session_date,
        attended: l.attended,
        contextLabel: l.teacherName,
        from: l.surah,
        to: l.ayah_range,
        grade: null,
        notes: l.notes,
      }));
      const groupItems: HistoryItem[] = groupAttendance.map((g) => ({
        id: `group-${g.id}`,
        date: g.sessionDate,
        attended: g.attended,
        contextLabel: `${locale === "en" && g.groupTitleEn ? g.groupTitleEn : g.groupTitle} · ${g.teacherName}`,
        from: g.recitationFrom,
        to: g.recitationTo,
        grade: g.grade,
        notes: g.notes,
      }));

      setHistory([...lessonItems, ...groupItems].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)));
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [locale]);

  return (
    <DashboardShell navItems={studentNav} userName={studentName} userSubtitle={studentTitle} onLogout={handleLogout}>
      <DashboardPageHeader title={t("lessonsTitle")} subtitle={t("lessonsSubtitle")} />

      <div className="flex flex-col gap-6">
        <div>
          <h3 className="mb-3 text-sm font-extrabold text-ink">{t("upcomingSessionsTitle")}</h3>
          {!upcomingReady ? null : upcoming.length === 0 ? (
            <div className="card p-5">
              <p className="text-sm text-ink-soft">{t("noUpcomingSessions")}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {upcoming.map((b) => (
                <div key={b.id} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold-light">
                      <IconClock className="h-5 w-5 text-gold-dark" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <div className="text-sm font-extrabold text-ink">{b.date}</div>
                        {liveRooms.get(b.id)?.teacherPresent && <PulseBadge color="red" label={tc("liveNowBadge")} />}
                      </div>
                      <div className="text-xs text-ink-soft">{tc("at")} {formatTimeSlot(b.time, locale)} · {tc("with")} {b.teacherName}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="w-fit rounded-pill bg-gold-light px-3 py-1 text-xs font-bold text-gold-dark">
                      {tStatus("lessonUpcoming")}
                    </span>
                    <JoinMeetingButton room={b.id} displayName={studentName} subject={t("sessionSubject")} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h3 className="mb-3 text-sm font-extrabold text-ink">{t("lessonsHistoryTitle")}</h3>
          {!ready ? null : history.length === 0 ? (
            <div className="card p-5">
              <p className="text-sm text-ink-soft">{t("noLessonsHistory")}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {history.map((h) => (
                <div key={h.id} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold-light">
                      <IconClock className="h-5 w-5 text-gold-dark" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-ink">
                          {h.attended ? [h.from, h.to].filter(Boolean).join(" — ") || tc("dash") : t("lessonAbsentLabel")}
                        </span>
                        {h.grade && <span className="badge w-fit">{h.grade}</span>}
                      </div>
                      <div className="text-xs text-ink-soft">{h.date} · {tc("with")} {h.contextLabel}</div>
                      {h.notes && <div className="mt-1 text-xs text-ink-soft">{h.notes}</div>}
                    </div>
                  </div>
                  {h.attended ? (
                    <span className="w-fit rounded-pill bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                      {tStatus("lessonCompleted")}
                    </span>
                  ) : (
                    <span className="w-fit rounded-pill bg-red-50 px-3 py-1 text-xs font-bold text-red-500 dark:bg-red-500/15 dark:text-red-400">
                      {tStatus("lessonAbsent")}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}

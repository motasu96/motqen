"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useToast } from "@/components/Toast";
import JoinMeetingButton from "@/components/dashboard/JoinMeetingButton";
import PulseBadge from "@/components/dashboard/PulseBadge";
import { useLiveRooms } from "@/lib/supabase/presence";
import { createClient } from "@/lib/supabase/client";
import { createBooking, getTakenSlots } from "@/lib/supabase/bookings";
import { getTeacherAvailableTimes, getTeacherWhatsApp } from "@/lib/supabase/teachers";
import { BookingCredit, canBook, getMyBookingCredit } from "@/lib/supabase/packages";
import { useUpcomingBookings } from "@/lib/supabase/useUpcomingBookings";
import { DEFAULT_AVAILABLE_TIMES, formatTimeSlot, platformNow } from "@/lib/timeSlots";
import { ADMIN_WHATSAPP_NUMBER, whatsappHref } from "@/lib/contact";
import { IconCalendar, IconCheck, IconClock, IconFamily, IconWhatsApp } from "@/components/icons";
import LocalTime from "@/components/dashboard/LocalTime";

function buildNextDays(count: number, dayLabels: string[]) {
  const days: { iso: string; label: string; dayNum: number }[] = [];
  const today = new Date(`${platformNow().iso}T00:00:00Z`);
  for (let i = 0; i < count; i++) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() + i);
    days.push({ iso: d.toISOString().slice(0, 10), label: dayLabels[d.getUTCDay()], dayNum: d.getUTCDate() });
  }
  return days;
}

type BookingType = "trial" | "group";

function WhatsAppLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-pill bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
    >
      <IconWhatsApp className="h-4 w-4" aria-hidden="true" />
      {label}
    </a>
  );
}

export default function BookingCalendar({ teacherId, teacherName }: { teacherId: string; teacherName: string }) {
  const { showToast } = useToast();
  const locale = useLocale();
  const t = useTranslations("Dashboard.student");
  const tc = useTranslations("Dashboard.common");
  const tp = useTranslations("Packages.student");

  const [availableTimes, setAvailableTimes] = useState<string[]>(DEFAULT_AVAILABLE_TIMES);
  const TIME_SLOTS = useMemo(
    () => availableTimes.map((hhmm) => ({ hhmm, label: formatTimeSlot(hhmm, locale) })),
    [availableTimes, locale]
  );
  const DAY_LABELS = tc.raw("weekDaysShort") as string[];

  const days = useMemo(() => buildNextDays(7, DAY_LABELS), [DAY_LABELS]);
  const [bookingType, setBookingType] = useState<BookingType>("trial");
  const [selectedDay, setSelectedDay] = useState(days[0].iso);
  const [confirmedFlash, setConfirmedFlash] = useState<string | null>(null);
  const [pendingSlot, setPendingSlot] = useState<{ day: string; hhmm: string } | null>(
    null
  );
  const [now, setNow] = useState(() => Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [studentName, setStudentName] = useState<string | null>(null);
  const [teacherWhatsApp, setTeacherWhatsApp] = useState<string | null>(null);
  const [lastBooked, setLastBooked] = useState<{ day: string; time: string } | null>(null);
  const [takenSlots, setTakenSlots] = useState<Set<string>>(new Set());
  const [slotsReady, setSlotsReady] = useState(false);
  // The student's private-lesson balance; null until read, or when it can't be
  // (e.g. the packages migration has not been run), in which case booking is
  // not blocked here.
  const [credit, setCredit] = useState<BookingCredit | null>(null);
  const { upcoming, ready, cancel, reload } = useUpcomingBookings();
  const liveRooms = useLiveRooms();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const times = await getTeacherAvailableTimes(createClient(), teacherId);
      if (cancelled || times.length === 0) return;
      setAvailableTimes(times);
    })();
    return () => {
      cancelled = true;
    };
  }, [teacherId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (cancelled || !user) return;
      setStudentId(user.id);
      const [taken, { data: profile }, whatsapp, myCredit] = await Promise.all([
        getTakenSlots(supabase, teacherId, days[0].iso, days[days.length - 1].iso),
        supabase.from("profiles").select("full_name").eq("id", user.id).single(),
        getTeacherWhatsApp(supabase, teacherId),
        getMyBookingCredit(supabase),
      ]);
      if (cancelled) return;
      setCredit(myCredit);
      setTakenSlots(taken);
      setTeacherWhatsApp(whatsapp);
      setStudentName((profile?.full_name as string | null) ?? null);
      setSlotsReady(true);
    }
    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherId]);

  // Keeps "now" fresh so a today's slot
  // that just passed greys itself out without needing a page reload.
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  const BOOKING_TYPES: { key: BookingType; label: string }[] = [
    { key: "trial", label: t("bookingTypeTrial") },
    { key: "group", label: t("bookingTypeGroup") },
  ];

  function isSlotTaken(day: string, hhmm: string) {
    return takenSlots.has(`${day}__${hhmm}`);
  }

  // A slot for today whose time has already passed can't be booked —
  // e.g. it's 4:20 now, so today's 4:00 slot is no longer offered.
  function isSlotPast(day: string, hhmm: string) {
    const gaza = platformNow(new Date(now));
    if (day !== gaza.iso) return day < gaza.iso;
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m <= gaza.minutes;
  }

  const bookable = canBook(credit);

  function handleSelectSlot(hhmm: string) {
    if (!bookable) {
      showToast(tp("toastNoCredit"), "error");
      return;
    }
    if (isSlotTaken(selectedDay, hhmm)) {
      showToast(t("toastSlotTaken"), "error");
      return;
    }
    if (isSlotPast(selectedDay, hhmm)) {
      showToast(t("toastSlotPast"), "error");
      return;
    }
    setPendingSlot({ day: selectedDay, hhmm });
  }

  async function handleConfirmHold() {
    if (!pendingSlot || !studentId) return;
    if (isSlotPast(pendingSlot.day, pendingSlot.hhmm)) {
      setPendingSlot(null);
      showToast(t("toastSlotPast"), "error");
      return;
    }
    setSubmitting(true);
    const { booking, error } = await createBooking(createClient(), {
      studentId,
      teacherId,
      date: pendingSlot.day,
      time: pendingSlot.hhmm,
    });
    setSubmitting(false);
    if (error === "slot_taken") {
      setTakenSlots((prev) => new Set(prev).add(`${pendingSlot.day}__${pendingSlot.hhmm}`));
      showToast(t("toastSlotTaken"), "error");
      setPendingSlot(null);
      return;
    }
    if (error === "no_package") {
      showToast(tp("toastNoCredit"), "error");
      setPendingSlot(null);
      setCredit(await getMyBookingCredit(createClient()));
      return;
    }
    if (error || !booking) {
      showToast(t("toastBookFailed"), "error");
      return;
    }
    setTakenSlots((prev) => new Set(prev).add(`${pendingSlot.day}__${pendingSlot.hhmm}`));
    // The booking itself is what makes the teacher's shared number readable (RLS).
    const [, whatsapp, newCredit] = await Promise.all([
      reload(),
      getTeacherWhatsApp(createClient(), teacherId),
      getMyBookingCredit(createClient()),
    ]);
    setTeacherWhatsApp(whatsapp);
    // With balances in place the lesson has already been paid for; the
    // "contact us for the price" next step only applies before they exist.
    if (credit === null && newCredit === null) setLastBooked({ day: pendingSlot.day, time: formatTimeSlot(pendingSlot.hhmm, locale) });
    setCredit(newCredit);
    setConfirmedFlash(pendingSlot.hhmm);
    showToast(t("toastBooked", { date: pendingSlot.day, time: formatTimeSlot(pendingSlot.hhmm, locale) }), "success");
    setPendingSlot(null);
    setTimeout(() => setConfirmedFlash(null), 1800);
  }

  function handleCancelHold() {
    setPendingSlot(null);
  }

  const nameParams = { hasName: studentName ? "yes" : "no", student: studentName ?? "" };
  const adminPricingHref = whatsappHref(ADMIN_WHATSAPP_NUMBER, t("adminPricingMessage", { teacher: teacherName }));
  const teacherPricingHref = teacherWhatsApp ? whatsappHref(teacherWhatsApp, t("teacherPricingMessage", nameParams)) : null;

  async function handleCancel(id: string) {
    const removed = upcoming.find((b) => b.id === id);
    const before = credit;
    const ok = await cancel(id);
    if (!ok) return;
    if (removed) {
      setTakenSlots((prev) => {
        const next = new Set(prev);
        next.delete(`${removed.date}__${removed.time}`);
        return next;
      });
    }
    const after = await getMyBookingCredit(createClient());
    setCredit(after);
    if (before && after) {
      const refunded = after.lessonsLeft > before.lessonsLeft || (after.trialAvailable && !before.trialAvailable);
      showToast(refunded ? tp("toastCancelRefunded") : tp("toastCancelLate"), refunded ? "success" : "info");
      return;
    }
    showToast(t("toastCancelled"), "info");
  }

  return (
    <div className="card flex flex-col gap-6 p-6 sm:p-7">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-base font-extrabold text-ink">
            <IconCalendar className="h-5 w-5 text-gold-dark" />
            {t("bookingTitle")}
          </h3>
          <p className="mt-1 text-xs text-ink-soft">{tc("with")} {teacherName}</p>
        </div>
      </div>

      <div
        className="grid grid-cols-2 gap-2 rounded-pill border border-line bg-bg p-1"
        role="group"
        aria-label={t("bookingTitle")}
      >
        {BOOKING_TYPES.map((bt) => (
          <button
            key={bt.key}
            type="button"
            onClick={() => setBookingType(bt.key)}
            aria-pressed={bookingType === bt.key}
            className={`rounded-pill px-2 py-2.5 text-xs font-bold transition-colors sm:text-sm ${
              bookingType === bt.key ? "bg-gold-gradient text-white shadow-soft" : "text-ink-soft"
            }`}
          >
            {bt.label}
          </button>
        ))}
      </div>

      {bookingType === "group" && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-bg p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-light">
            <IconFamily className="h-5 w-5 text-gold-dark" />
          </span>
          <div>
            <h4 className="text-sm font-extrabold text-ink">{t("bookingTypeGroupTitle")}</h4>
            <p className="text-sm text-ink-soft">{t("bookingTypeGroupDesc")}</p>
          </div>
          <Link href={`/dashboard/student/groups?teacherId=${teacherId}`} className="btn-outline">
            {t("bookingTypeGroupCta")}
          </Link>
        </div>
      )}

      {bookingType === "trial" && (
        <>
          {credit === null ? (
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-bg p-5">
              <div>
                <h4 className="text-sm font-extrabold text-ink">{t("paidLessonTitle")}</h4>
                <p className="mt-1 text-xs text-ink-soft">{t("bookingTypeTrialNote")}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <WhatsAppLink href={adminPricingHref} label={t("contactAdminWhatsApp")} />
                {teacherPricingHref && (
                  <WhatsAppLink href={teacherPricingHref} label={t("contactTeacherWhatsApp", { teacher: teacherName })} />
                )}
              </div>
            </div>
          ) : (
            <div
              className={`flex flex-col gap-3 rounded-2xl border p-5 ${bookable ? "border-gold bg-gold-light" : "border-line bg-bg"}`}
            >
              {credit.trialAvailable ? (
                <p className="text-sm font-extrabold text-ink">{tp("bookingTrial")}</p>
              ) : credit.lessonsLeft > 0 ? (
                <p className="text-sm font-extrabold text-ink">{tp("bookingCredit", { count: credit.lessonsLeft })}</p>
              ) : (
                <p className="text-sm font-extrabold text-ink">{tp("bookingNoCredit")}</p>
              )}
              {credit.trialAvailable && credit.lessonsLeft > 0 ? (
                <p className="text-xs text-ink-soft">{tp("bookingCredit", { count: credit.lessonsLeft })}</p>
              ) : null}
              <p className="text-xs text-ink-soft">{tp("policy")}</p>
              {!bookable ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Link href="/dashboard/student/packages" className="btn-primary">
                    {tp("bookingViewPackages")}
                  </Link>
                  <WhatsAppLink href={adminPricingHref} label={t("contactAdminWhatsApp")} />
                </div>
              ) : null}
            </div>
          )}

          <div className="flex gap-2 overflow-x-auto pb-1">
            {days.map((d) => (
              <button
                key={d.iso}
                onClick={() => setSelectedDay(d.iso)}
                aria-pressed={selectedDay === d.iso}
                aria-label={t("bookingDaySelectAria", { label: d.label, num: d.dayNum })}
                className={`flex shrink-0 flex-col items-center gap-1 rounded-2xl border px-4 py-3 text-center transition-colors ${
                  selectedDay === d.iso ? "border-gold bg-gold-light" : "border-line bg-bg hover:border-gold/60"
                }`}
              >
                <span className="text-xs text-ink-soft">{d.label}</span>
                <span className="text-sm font-extrabold text-ink">{d.dayNum}</span>
              </button>
            ))}
          </div>

          <p className="text-xs text-ink-soft">{tc("gazaTimeNote")}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {TIME_SLOTS.map(({ hhmm, label: time }) => {
              const taken = slotsReady && isSlotTaken(selectedDay, hhmm);
              const past = isSlotPast(selectedDay, hhmm);
              const disabled = taken || past || !bookable;
              const justConfirmed = confirmedFlash === hhmm;
              const isPending = pendingSlot?.day === selectedDay && pendingSlot?.hhmm === hhmm;
              return (
                <button
                  key={hhmm}
                  disabled={disabled}
                  onClick={() => handleSelectSlot(hhmm)}
                  aria-label={
                    taken
                      ? t("bookingSlotTakenAria", { time })
                      : past
                      ? t("bookingSlotPastAria", { time })
                      : t("bookingSlotFreeAria", { time })
                  }
                  className={`flex flex-col items-center gap-1 rounded-2xl border px-3 py-3 text-sm font-bold transition-colors ${
                    disabled
                      ? "cursor-not-allowed border-line bg-bg text-ink-soft/60"
                      : justConfirmed
                      ? "animate-confirm-pulse border-gold bg-gold-gradient text-white"
                      : isPending
                      ? "border-gold bg-gold-light text-gold-dark"
                      : "border-line bg-bg text-ink hover:border-gold hover:text-gold-dark"
                  }`}
                >
                  <IconClock className="h-4 w-4" />
                  {time}
                  {taken && <span className="text-[10px] font-normal">{t("bookingSlotTaken")}</span>}
                  {!taken && past && <span className="text-[10px] font-normal">{t("bookingSlotPast")}</span>}
                  {justConfirmed && <span className="text-[10px] font-normal">{t("bookingSlotConfirmed")}</span>}
                </button>
              );
            })}
          </div>

          {pendingSlot && (
            <div className="animate-fade-up flex flex-col gap-3 rounded-2xl border border-gold bg-gold-light p-5">
              <div>
                <h4 className="text-sm font-extrabold text-ink">{t("pendingHoldTitle")}</h4>
                <p className="text-sm text-ink">{pendingSlot.day} — {formatTimeSlot(pendingSlot.hhmm, locale)}</p>
                <LocalTime date={pendingSlot.day} time={pendingSlot.hhmm} />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button onClick={handleConfirmHold} disabled={submitting} className="btn-primary disabled:opacity-70">
                  {t("pendingHoldConfirm")}
                </button>
                <button onClick={handleCancelHold} className="text-sm font-bold text-ink-soft hover:text-gold-dark">
                  {t("pendingHoldCancel")}
                </button>
              </div>
            </div>
          )}

          {lastBooked && (
            <div className="animate-fade-up flex flex-col gap-3 rounded-2xl border border-gold bg-gold-light p-5">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-extrabold text-ink">
                  <IconCheck className="h-4 w-4 text-gold-dark" aria-hidden="true" />
                  {t("bookedNextStepTitle", { date: lastBooked.day, time: lastBooked.time })}
                </h4>
                <p className="mt-1 text-sm text-ink">{t("bookedNextStepDesc")}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <WhatsAppLink
                  href={whatsappHref(
                    ADMIN_WHATSAPP_NUMBER,
                    t("adminBookedMessage", { ...nameParams, teacher: teacherName, date: lastBooked.day, time: lastBooked.time })
                  )}
                  label={t("contactAdminWhatsApp")}
                />
                {teacherPricingHref && (
                  <WhatsAppLink href={teacherPricingHref} label={t("contactTeacherWhatsApp", { teacher: teacherName })} />
                )}
                <button onClick={() => setLastBooked(null)} className="text-sm font-bold text-ink-soft hover:text-gold-dark">
                  {t("bookedNextStepDismiss")}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <div className="border-t border-line pt-5">
        <h4 className="mb-3 text-sm font-extrabold text-ink">{t("upcomingSessionsTitle")}</h4>
        {!ready ? null : upcoming.length === 0 ? (
          <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-light">
              <IconCalendar className="h-4 w-4 text-gold-dark" />
            </span>
            <p className="text-sm text-ink-soft">{t("noUpcomingSessions")}</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {upcoming.map((b) => (
              <li key={b.id} className="flex items-center justify-between rounded-2xl border border-line bg-bg px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gold-light">
                    <IconCheck className="h-4 w-4 text-gold-dark" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="text-sm font-bold text-ink">{b.date} — {formatTimeSlot(b.time, locale)}</div>
                      {liveRooms.get(b.id)?.teacherPresent && <PulseBadge color="red" label={tc("liveNowBadge")} />}
                    </div>
                    <div className="text-xs text-ink-soft">{tc("with")} {b.teacherName}</div>
                    <LocalTime date={b.date} time={b.time} />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <JoinMeetingButton room={b.id} displayName={studentName || tc("studentName")} subject={t("sessionSubject")} label={tc("join")} />
                  <button
                    onClick={() => handleCancel(b.id)}
                    aria-label={t("cancelSessionAria", { date: b.date, time: formatTimeSlot(b.time, locale) })}
                    className="text-xs font-bold text-ink-soft transition-colors hover:text-red-500"
                  >
                    {tc("cancel")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

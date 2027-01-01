"use client";

import { ReactNode, Suspense, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import Logo from "@/components/Logo";
import PasswordInput from "@/components/PasswordInput";
import { openPrograms } from "@/data/programs";
import { COUNTRIES, countryFlagEmoji, getCountryByIso } from "@/data/countries";
import { IconCheck, IconFamily, IconStar, IconUsers } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { localize } from "@/lib/localize";
import { createClient } from "@/lib/supabase/client";
import { findMatchingGroups, findMatchingTeachers, MatchedGroup, MatchedTeacher } from "@/lib/supabase/teacherMatching";
import { formatTimeSlot } from "@/lib/timeSlots";
import { isSignupClosed } from "@/lib/features";
import { fullPhoneNumber, toLatinDigits } from "@/lib/phone";

type StudentType = "male" | "female";
type StepKind = "type" | "info" | "teacher" | "confirm";
type SelectedMatch = { kind: "group"; id: string; label: string } | { kind: "teacher"; id: string; slug: string; label: string } | null;
// Children's programs are for up to this age...
const CHILD_MAX_AGE = 12;
// ...but anyone younger than this is signed up by a guardian.
const ADULT_AGE = 18;
const MIN_AGE = 4;
const MAX_AGE = 90;

function SignupFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedProgram = searchParams.get("program") ?? "";
  const { showToast } = useToast();
  const t = useTranslations("Signup");
  const tLogin = useTranslations("Login");
  const locale = useLocale();

  const STUDENT_TYPES: { key: StudentType; title: string; desc: string }[] = [
    { key: "male", title: t("typeMaleTitle"), desc: t("typeMaleDesc") },
    { key: "female", title: t("typeFemaleTitle"), desc: t("typeFemaleDesc") },
  ];

  const WEEK_DAYS = t.raw("weekDays") as string[];

  const [step, setStep] = useState(0);
  const [studentType, setStudentType] = useState<StudentType | null>(null);
  const [age, setAge] = useState<number | null>(null);
  const [programSlug, setProgramSlug] = useState(preselectedProgram);
  const [countryIso, setCountryIso] = useState("SA");
  const [phoneCountryIso, setPhoneCountryIso] = useState("SA");
  const [phoneCountryTouched, setPhoneCountryTouched] = useState(false);
  const [form, setForm] = useState({ name: "", city: "", phone: "", email: "", password: "", confirmPassword: "" });
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [guardianAgreed, setGuardianAgreed] = useState(false);

  const [matchedGroups, setMatchedGroups] = useState<MatchedGroup[]>([]);
  const [matchedTeachers, setMatchedTeachers] = useState<MatchedTeacher[]>([]);
  const [matchLoading, setMatchLoading] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<SelectedMatch>(null);

  const selectedCountry = getCountryByIso(countryIso) ?? COUNTRIES[0];
  const selectedPhoneCountry = getCountryByIso(phoneCountryIso) ?? COUNTRIES[0];
  const fullPhone = fullPhoneNumber(selectedPhoneCountry.dialCode, form.phone);
  const ageGroup: "child" | "adult" | null = age === null ? null : age <= CHILD_MAX_AGE ? "child" : "adult";
  const needsGuardian = age !== null && age < ADULT_AGE;

  // Residence country picks the phone dial code by default; once the
  // student changes the dial code on its own, it stops following.
  useEffect(() => {
    if (!phoneCountryTouched) setPhoneCountryIso(countryIso);
  }, [countryIso, phoneCountryTouched]);

  // Only the programs that fit the student type + age chosen in step 1
  // (e.g. hide the women's program from a male signup, hide the
  // children's program from an adult) — applied once that step is
  // actually completed, so a program preselected via ?program= on the
  // very first step isn't wiped out before the student has answered.
  const signupClosed = isSignupClosed(studentType);
  const availablePrograms = useMemo(() => {
    if (!studentType) return openPrograms;
    return openPrograms.filter((p) => {
      if (p.category === "women") return studentType === "female";
      if (p.category === "children") return ageGroup === "child";
      if (p.category === "adults") return ageGroup === "adult";
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentType, ageGroup]);

  useEffect(() => {
    if (programSlug && !availablePrograms.some((p) => p.slug === programSlug)) {
      setProgramSlug("");
    }
  }, [availablePrograms, programSlug]);

  const steps: StepKind[] = ["type", "info", "teacher", "confirm"];

  const STEP_LABELS: Record<StepKind, string> = {
    type: t("step1"),
    info: t("step2"),
    teacher: t("step3b"),
    confirm: t("step4"),
  };
  const stepKind = steps[Math.min(step, steps.length - 1)];

  const selectedProgram = useMemo(() => {
    const p = openPrograms.find((p) => p.slug === programSlug);
    return p ? localize(p, locale) : undefined;
  }, [programSlug, locale]);

  useEffect(() => {
    if (stepKind !== "teacher" || !process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    let cancelled = false;
    setSelectedMatch(null);
    setSelectedDays([]);
    setSelectedTime("");
    (async () => {
      setMatchLoading(true);
      const supabase = createClient();
      const [groups, teachers] = await Promise.all([
        findMatchingGroups(supabase, { programSlug }),
        findMatchingTeachers(supabase, { programSlug }),
      ]);
      if (cancelled) return;
      setMatchedGroups(groups.filter((g) => g.enrolledCount < g.capacity));
      setMatchedTeachers(teachers);
      setMatchLoading(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKind, programSlug]);

  // The days/times the currently selected private teacher declared as
  // available — a group circle has a single fixed day + time instead, set
  // directly when the group is picked.
  const selectedTeacherMatch = selectedMatch?.kind === "teacher" ? matchedTeachers.find((mt) => mt.id === selectedMatch.id) : undefined;
  const selectedTeacherTimes = selectedTeacherMatch?.availableTimes ?? [];

  function validateStep(): string | null {
    if (stepKind === "type" && !studentType) return t("errorStudentType");
    if (stepKind === "type" && signupClosed) return t("femaleClosed");
    if (stepKind === "type" && (age === null || age < MIN_AGE || age > MAX_AGE)) return t("errorAge");
    if (stepKind === "info") {
      if (!form.name.trim() || !form.phone.trim()) return t("errorNamePhone");
      if (!fullPhone) return t("errorPhone");
      if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return t("errorEmail");
      if (form.password.trim().length < 6) return t("errorPassword");
      if (form.password.trim() !== form.confirmPassword.trim()) return t("errorPasswordMatch");
      if (!programSlug) return t("errorProgram");
    }
    if (stepKind === "teacher" && selectedMatch?.kind === "teacher" && selectedTeacherTimes.length > 0 && !selectedTime) {
      return t("errorMatchTime");
    }
    return null;
  }

  function goTo(target: number) {
    setStep(target);
    window.scrollTo({ top: 0 });
  }
  function next() {
    const error = validateStep();
    if (error) {
      showToast(error, "error");
      return;
    }
    if (step < steps.length - 1) goTo(step + 1);
  }
  function back() {
    if (step > 0) goTo(step - 1);
  }

  async function confirm() {
    if (needsGuardian && !guardianAgreed) {
      showToast(t("errorGuardian"), "error");
      return;
    }
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
      showToast(t("errorSignup"), "error");
      return;
    }
    setSubmitting(true);

    let result;
    try {
      result = await createClient().auth.signUp({
        email: form.email.trim(),
        password: form.password.trim(),
        options: {
          data: { role: "student", full_name: form.name.trim(), phone: fullPhone, country: selectedCountry.iso, city: form.city.trim() },
        },
      });
    } catch {
      setSubmitting(false);
      showToast(t("errorSignup"), "error");
      return;
    }
    const { data, error } = result;
    const user = data.user;

    // With email confirmation on, an address that already has an account
    // comes back as a user with no identities instead of an error.
    if (error || !user || user.identities?.length === 0) {
      setSubmitting(false);
      const message = error?.message ?? "";
      if (!error || /registered|already/i.test(message)) showToast(t("errorEmailTaken"), "error");
      else if (/rate|too many|seconds/i.test(message)) showToast(t("errorTooMany"), "error");
      else if (/password/i.test(message)) showToast(t("errorWeakPassword"), "error");
      else showToast(t("errorSignup"), "error");
      return;
    }

    const registration = JSON.stringify({
      userId: user.id,
      gender: studentType,
      age,
      programSlug,
      preferredDays: selectedDays,
      preferredTime: selectedTime,
      country: selectedCountry.iso,
      city: form.city.trim(),
      email: form.email.trim(),
      groupId: selectedMatch?.kind === "group" ? selectedMatch.id : null,
      preferredTeacherId: selectedMatch?.kind === "teacher" ? selectedMatch.id : null,
    });
    let saved: { groupJoined?: boolean } | null = null;
    for (let attempt = 0; attempt < 2 && !saved; attempt++) {
      try {
        const res = await fetch("/api/student-registration", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: registration,
        });
        if (res.ok) saved = await res.json();
      } catch {}
    }

    // The server mails the address stored on the new account, not one we send.
    fetch("/api/welcome-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: user.id, locale }),
      keepalive: true,
    }).catch(() => {});

    setSubmitting(false);
    const groupMissed = selectedMatch?.kind === "group" && saved?.groupJoined === false;
    if (!saved) showToast(t("detailsNotSaved"), "error");
    else if (groupMissed) showToast(t("groupNotJoined"), "error");

    if (!data.session) {
      showToast(t("confirmEmailNotice"), "success");
      router.push("/login");
      return;
    }
    if (saved && !groupMissed) showToast(t("toastSuccess"), "success");
    // Straight to booking the free lesson with the teacher they chose.
    if (selectedMatch?.kind === "teacher") router.push(`/dashboard/student/teachers/${selectedMatch.slug}`);
    else if (groupMissed) router.push("/dashboard/student/groups");
    else router.push("/dashboard/student");
  }

  const policyLink = (href: string) =>
    function PolicyLink(chunks: ReactNode) {
      return (
        <Link href={href} target="_blank" className="font-bold text-gold-dark hover:underline">
          {chunks}
        </Link>
      );
    };

  return (
    <div className="container-page py-14 sm:py-16">
      <div className="mx-auto max-w-2xl">
        <div className="mb-10 flex flex-col items-center gap-2 text-center">
          <Logo />
          <h1 className="mt-2 text-2xl font-extrabold text-ink">{t("title")}</h1>
          <p className="text-sm text-ink-soft">{t("subtitle")}</p>
        </div>

        {/* Step indicator */}
        <ol className="mb-10 flex items-center justify-center gap-2 sm:gap-4" aria-label={t("stepsLabel")}>
          {steps.map((kind, i) => (
            <li key={kind} className="flex items-center gap-2 sm:gap-4">
              <div className="flex flex-col items-center gap-2">
                <div
                  aria-current={i === step ? "step" : undefined}
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition-colors ${
                    i < step
                      ? "bg-gold-gradient text-white"
                      : i === step
                      ? "bg-gold-gradient text-white shadow-soft"
                      : "border border-line bg-card text-ink-soft"
                  }`}
                >
                  {i < step ? <IconCheck className="h-4 w-4" aria-hidden="true" /> : i + 1}
                </div>
                <span className={`hidden text-xs font-bold sm:block ${i <= step ? "text-ink" : "text-ink-soft"}`}>
                  {STEP_LABELS[kind]}
                </span>
              </div>
              {i < steps.length - 1 && <div className={`h-0.5 w-6 sm:w-12 ${i < step ? "bg-gold" : "bg-line"}`} />}
            </li>
          ))}
        </ol>

        <div key={step} className="card animate-fade-up p-7 sm:p-9">
          {stepKind === "type" && (
            <div className="flex flex-col gap-5">
              <h2 className="text-lg font-extrabold text-ink">{t("chooseType")}</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {STUDENT_TYPES.map((type) => (
                  <button
                    key={type.key}
                    onClick={() => setStudentType(type.key)}
                    aria-pressed={studentType === type.key}
                    className={`flex flex-col items-center gap-3 rounded-2xl border p-6 text-center transition-colors ${
                      studentType === type.key ? "border-gold bg-gold-light" : "border-line bg-bg hover:border-gold/60"
                    }`}
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-card">
                      <span className="text-lg font-extrabold text-gold-dark">{type.title[0]}</span>
                    </div>
                    <div>
                      <div className="font-extrabold text-ink">{type.title}</div>
                      <div className="text-xs text-ink-soft">{type.desc}</div>
                    </div>
                  </button>
                ))}
              </div>

              {signupClosed && (
                <div className="rounded-2xl border border-gold bg-gold-light p-4 text-sm text-ink" role="status">
                  <p>{t("femaleClosed")}</p>
                  <Link href="/contact" className="mt-2 inline-block font-bold text-gold-dark hover:underline">
                    {t("femaleClosedCta")}
                  </Link>
                </div>
              )}

              {studentType && !signupClosed && (
                <div className="flex flex-col gap-2">
                  <label htmlFor="signup-age" className="text-sm font-bold text-ink">
                    {t("ageLabel")}
                  </label>
                  <input
                    id="signup-age"
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    dir="ltr"
                    className="input max-w-[160px]"
                    placeholder={t("agePlaceholder")}
                    value={age ?? ""}
                    onChange={(e) => {
                      const digits = toLatinDigits(e.target.value).replace(/\D/g, "");
                      setAge(digits ? Number(digits) : null);
                    }}
                  />
                  {ageGroup && (
                    <span className="text-xs text-ink-soft">
                      {needsGuardian ? t("guardianHint") : t("ageGroupAdultHint")}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {stepKind === "info" && (
            <div className="flex flex-col gap-5">
              <h2 className="text-lg font-extrabold text-ink">{t("studentInfo")}</h2>
              <div className="flex flex-col gap-2">
                <label htmlFor="signup-name" className="text-sm font-bold text-ink">{t("nameLabel")}</label>
                <input
                  id="signup-name"
                  className="input"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder={t("namePlaceholder")}
                />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label htmlFor="signup-country" className="text-sm font-bold text-ink">{t("countryLabel")}</label>
                  <select
                    id="signup-country"
                    className="input"
                    value={countryIso}
                    onChange={(e) => setCountryIso(e.target.value)}
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.iso} value={c.iso}>
                        {locale === "en" ? c.nameEn : c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="signup-city" className="text-sm font-bold text-ink">{t("cityLabel")}</label>
                  <input
                    id="signup-city"
                    className="input"
                    value={form.city}
                    onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                    placeholder={t("cityPlaceholder")}
                  />
                </div>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label htmlFor="signup-phone" className="text-sm font-bold text-ink">
                    {t(needsGuardian ? "guardianPhoneLabel" : "phoneLabel")}
                  </label>
                  <div dir="ltr" className="flex gap-2">
                    <select
                      aria-label={t("phoneCountryCodeLabel")}
                      className="input w-28 shrink-0 px-2"
                      value={phoneCountryIso}
                      onChange={(e) => {
                        setPhoneCountryIso(e.target.value);
                        setPhoneCountryTouched(true);
                      }}
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.iso} value={c.iso}>
                          {countryFlagEmoji(c.iso)} {c.dialCode}
                        </option>
                      ))}
                    </select>
                    <input
                      id="signup-phone"
                      className="input min-w-0 flex-1"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                      placeholder={t("phonePlaceholder")}
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="signup-email" className="text-sm font-bold text-ink">
                    {t(needsGuardian ? "guardianEmailLabel" : "emailLabel")}
                  </label>
                  <input
                    id="signup-email"
                    dir="ltr"
                    type="email"
                    required
                    className="input"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder={t("emailPlaceholder")}
                  />
                </div>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label htmlFor="signup-password" className="text-sm font-bold text-ink">{t("passwordLabel")}</label>
                  <PasswordInput
                    id="signup-password"
                    dir="ltr"
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    placeholder={t("passwordPlaceholder")}
                    showLabel={tLogin("showPassword")}
                    hideLabel={tLogin("hidePassword")}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="signup-confirm-password" className="text-sm font-bold text-ink">
                    {t("confirmPasswordLabel")}
                  </label>
                  <PasswordInput
                    id="signup-confirm-password"
                    dir="ltr"
                    value={form.confirmPassword}
                    onChange={(e) => setForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                    placeholder={t("passwordPlaceholder")}
                    showLabel={tLogin("showPassword")}
                    hideLabel={tLogin("hidePassword")}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="signup-program" className="text-sm font-bold text-ink">{t("programLabel")}</label>
                <select
                  id="signup-program"
                  className="input"
                  value={programSlug}
                  onChange={(e) => setProgramSlug(e.target.value)}
                >
                  <option value="">{t("programPlaceholder")}</option>
                  {availablePrograms.map((p) => {
                    const lp = localize(p, locale);
                    return (
                      <option key={p.slug} value={p.slug}>
                        {lp.title}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
          )}

          {stepKind === "teacher" && (
            <div className="flex flex-col gap-6">
              <div>
                <h2 className="text-lg font-extrabold text-ink">{t("teacherMatchTitle")}</h2>
                <p className="mt-1 text-sm text-ink-soft">{t("teacherMatchSubtitle")}</p>
              </div>

              {matchLoading ? (
                <p className="text-sm text-ink-soft">{t("teacherMatchLoading")}</p>
              ) : matchedGroups.length === 0 && matchedTeachers.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line p-5 text-center">
                  <p className="text-sm text-ink-soft">{t("teacherMatchEmpty")}</p>
                </div>
              ) : (
                <>
                  {matchedGroups.length > 0 && (
                    <fieldset className="flex flex-col gap-3">
                      <legend className="mb-1 text-sm font-bold text-ink">{t("teacherMatchGroupsTitle")}</legend>
                      {matchedGroups.map((g) => {
                        const title = locale === "en" && g.titleEn ? g.titleEn : g.title;
                        const selected = selectedMatch?.kind === "group" && selectedMatch.id === g.id;
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => {
                              setSelectedMatch({ kind: "group", id: g.id, label: `${title} — ${g.teacherName}` });
                              setSelectedTime(g.sessionTime);
                            }}
                            aria-pressed={selected}
                            className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-start transition-colors ${
                              selected ? "border-gold bg-gold-light" : "border-line bg-bg hover:border-gold/60"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-card">
                                <IconUsers className="h-5 w-5 text-gold-dark" aria-hidden="true" />
                              </span>
                              <div>
                                <div className="font-extrabold text-ink">{title}</div>
                                <div className="text-xs text-ink-soft">
                                  {g.teacherName} · {g.days.map((d) => WEEK_DAYS[d]).join("، ")} · {formatTimeSlot(g.sessionTime, locale)}
                                </div>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-pill bg-card px-3 py-1 text-xs font-bold text-ink-soft">
                              {g.enrolledCount}/{g.capacity}
                            </span>
                          </button>
                        );
                      })}
                    </fieldset>
                  )}

                  {matchedTeachers.length > 0 && (
                    <fieldset className="flex flex-col gap-3">
                      <legend className="mb-1 text-sm font-bold text-ink">{t("teacherMatchPrivateTitle")}</legend>
                      <p className="text-xs text-ink-soft">{t("teacherMatchPrivatePaidNote")}</p>
                      {matchedTeachers.map((mt) => {
                        const selected = selectedMatch?.kind === "teacher" && selectedMatch.id === mt.id;
                        const sortedDays = [...mt.availableDays].sort((a, b) => a - b);
                        return (
                          <button
                            key={mt.id}
                            type="button"
                            onClick={() => {
                              setSelectedMatch({ kind: "teacher", id: mt.id, slug: mt.slug, label: mt.name });
                              setSelectedDays(mt.availableDays);
                              setSelectedTime("");
                            }}
                            aria-pressed={selected}
                            className={`flex flex-col gap-3 rounded-2xl border p-4 text-start transition-colors ${
                              selected ? "border-gold bg-gold-light" : "border-line bg-bg hover:border-gold/60"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-card">
                                <IconFamily className="h-5 w-5 text-gold-dark" aria-hidden="true" />
                              </span>
                              <div>
                                <div className="font-extrabold text-ink">{mt.name}</div>
                                <div className="flex items-center gap-1 text-xs text-ink-soft">
                                  {mt.rating !== null && (
                                    <>
                                      <IconStar className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                                      {mt.rating} ·
                                    </>
                                  )}
                                  {mt.specialties.length > 0 && <span>{mt.specialties.join("، ")}</span>}
                                </div>
                              </div>
                            </div>
                            <div className="flex flex-col gap-1.5 text-xs text-ink-soft">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-ink">{t("teacherMatchDaysLabel")}:</span>
                                {sortedDays.length > 0 ? (
                                  sortedDays.map((d) => (
                                    <span key={d} className="rounded-pill bg-card px-2 py-0.5">
                                      {WEEK_DAYS[d]}
                                    </span>
                                  ))
                                ) : (
                                  <span>{t("dash")}</span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-ink">{t("teacherMatchTimesLabel")}:</span>
                                {mt.availableTimes.length > 0 ? (
                                  mt.availableTimes.map((time) => (
                                    <span key={time} className="rounded-pill bg-card px-2 py-0.5">
                                      {formatTimeSlot(time, locale)}
                                    </span>
                                  ))
                                ) : (
                                  <span>{t("dash")}</span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </fieldset>
                  )}
                </>
              )}

              {selectedMatch?.kind === "teacher" && (
                <fieldset className="flex flex-col gap-3 rounded-2xl border border-line bg-bg p-4">
                  <legend className="mb-1 text-sm font-bold text-ink">{t("teacherMatchTimeTitle")}</legend>
                  {selectedTeacherTimes.length === 0 ? (
                    <p className="text-xs text-ink-soft">{t("teacherMatchTimeEmpty")}</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {selectedTeacherTimes.map((time) => {
                        const label = formatTimeSlot(time, locale);
                        return (
                          <button
                            key={time}
                            type="button"
                            onClick={() => setSelectedTime(label)}
                            aria-pressed={selectedTime === label}
                            className={`rounded-pill px-4 py-2 text-sm font-bold transition-colors ${
                              selectedTime === label
                                ? "bg-gold-gradient text-white shadow-soft"
                                : "border border-line bg-card text-ink-soft hover:text-gold-dark"
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </fieldset>
              )}

              {selectedMatch && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMatch(null);
                    setSelectedDays([]);
                    setSelectedTime("");
                  }}
                  className="self-start text-xs font-bold text-ink-soft hover:text-gold-dark"
                >
                  {t("teacherMatchClearSelection")}
                </button>
              )}
            </div>
          )}

          {stepKind === "confirm" && (
            <div className="flex flex-col gap-5">
              <h2 className="text-lg font-extrabold text-ink">{t("confirmSubscription")}</h2>
              <div className="flex flex-col divide-y divide-line rounded-2xl border border-line">
                <SummaryRow label={t("summaryType")} value={STUDENT_TYPES.find((tp) => tp.key === studentType)?.title ?? t("dash")} />
                <SummaryRow label={t("summaryAge")} value={age ? String(age) : t("dash")} />
                <SummaryRow label={t("summaryProgram")} value={selectedProgram?.title ?? t("dash")} />
                <SummaryRow label={t("summaryName")} value={form.name || t("dash")} />
                <SummaryRow label={t("summaryCountry")} value={locale === "en" ? selectedCountry.nameEn : selectedCountry.name} />
                <SummaryRow label={t("summaryCity")} value={form.city || t("dash")} />
                <SummaryRow label={t("summaryPhone")} value={fullPhone ?? t("dash")} />
                <SummaryRow
                  label={t("summaryDays")}
                  value={selectedDays.map((i) => WEEK_DAYS[i]).join("، ") || t("dash")}
                />
                <SummaryRow label={t("summaryTime")} value={selectedTime || t("dash")} />
                {selectedMatch && (
                  <SummaryRow
                    label={selectedMatch.kind === "group" ? t("summaryGroup") : t("summaryPreferredTeacher")}
                    value={selectedMatch.label}
                  />
                )}
              </div>
              {needsGuardian && (
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-bg p-4 text-sm leading-relaxed text-ink">
                  <input
                    type="checkbox"
                    className="mt-1 h-5 w-5 shrink-0 accent-gold-dark"
                    checked={guardianAgreed}
                    onChange={(e) => setGuardianAgreed(e.target.checked)}
                  />
                  <span>{t.rich("guardianConsent", { policy: policyLink("/child-safety") })}</span>
                </label>
              )}
              <p className="text-xs leading-relaxed text-ink-soft">
                {t.rich("termsNotice", { terms: policyLink("/terms"), privacy: policyLink("/privacy") })}
              </p>
            </div>
          )}

          <div className="mt-8 flex items-center justify-between gap-4">
            {step > 0 ? (
              <button onClick={back} className="btn-outline">
                {t("back")}
              </button>
            ) : (
              <Link href="/login" className="text-sm font-bold text-ink-soft hover:text-gold-dark">
                {t("haveAccount")}
              </Link>
            )}

            {step < steps.length - 1 ? (
              <button onClick={next} className="btn-primary">
                {t("next")} ‹
              </button>
            ) : (
              <button onClick={confirm} disabled={submitting} className="btn-primary disabled:opacity-70">
                {submitting ? t("confirming") : t("confirm")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-5 py-3.5 text-sm">
      <span className="text-ink-soft">{label}</span>
      {/* bdi: a phone number keeps its + in front inside Arabic text */}
      <bdi className="font-bold text-ink">{value}</bdi>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense>
      <SignupFlow />
    </Suspense>
  );
}

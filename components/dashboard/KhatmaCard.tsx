"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { getMyKhatma, saveMyKhatma } from "@/lib/supabase/khatma";
import { KhatmaChallenge, khatmaStatus, ramadanDay } from "@/lib/ramadan";
import { platformNow } from "@/lib/timeSlots";
import { useToast } from "@/components/Toast";
import { IconCheck } from "@/components/icons";

const GOALS = [1, 2, 3];

// The student's Ramadan khatma: pick a goal, then one press a day.
export default function KhatmaCard() {
  const t = useTranslations("Ramadan");
  const { showToast } = useToast();
  const [studentId, setStudentId] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<KhatmaChallenge | null>(null);
  const [ready, setReady] = useState(false);
  const [goal, setGoal] = useState(1);
  const [editingGoal, setEditingGoal] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const mine = await getMyKhatma(supabase, user.id);
      if (cancelled) return;
      setStudentId(user.id);
      setChallenge(mine);
      if (mine) setGoal(mine.goal);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function save(next: KhatmaChallenge) {
    if (!studentId || saving) return;
    setSaving(true);
    const ok = await saveMyKhatma(createClient(), studentId, next);
    setSaving(false);
    if (!ok) {
      showToast(t("saveError"), "error");
      return;
    }
    setChallenge(next);
    setEditingGoal(false);
  }

  if (!ready) return null;

  if (!challenge || editingGoal) {
    return (
      <div className="card flex flex-col gap-4 border-gold p-6">
        <div>
          <h2 className="text-base font-extrabold text-ink">{t("khatmaTitle")}</h2>
          <p className="mt-1 text-sm text-ink-soft">{t("khatmaIntro")}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {GOALS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setGoal(n)}
              aria-pressed={goal === n}
              className={`rounded-2xl border p-4 text-center transition-colors ${goal === n ? "border-gold bg-gold-light" : "border-line bg-bg hover:border-gold/60"}`}
            >
              <span className="block font-extrabold text-ink">{t("goalOption", { count: n })}</span>
              <span className="text-xs text-ink-soft">{t("goalDaily", { count: n })}</span>
            </button>
          ))}
        </div>
        <button
          onClick={() =>
            save({ goal, juz_done: Math.min(challenge?.juz_done ?? 0, goal * 30), last_read_on: challenge?.last_read_on ?? null })
          }
          disabled={saving}
          className="btn-primary w-fit disabled:opacity-70"
        >
          {challenge ? t("changeGoal") : t("start")}
        </button>
      </div>
    );
  }

  const today = platformNow().iso;
  const status = khatmaStatus(challenge, today);
  const setJuz = (juz: number, lastRead: string | null = challenge.last_read_on) =>
    save({ ...challenge, juz_done: Math.min(Math.max(juz, 0), status.total), last_read_on: lastRead });

  return (
    <div className="card flex flex-col gap-4 border-gold p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-extrabold text-ink">{t("khatmaTitle")}</h2>
        <button onClick={() => setEditingGoal(true)} className="text-xs font-bold text-gold-dark hover:underline">
          {t("goalOption", { count: challenge.goal })} · {t("changeGoal")}
        </button>
      </div>

      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <span className="text-lg font-extrabold text-ink">{t("progress", { done: challenge.juz_done, total: status.total })}</span>
          <span className="text-sm font-bold text-gold-dark">{status.percent}%</span>
        </div>
        <div
          className="h-3 overflow-hidden rounded-full bg-bg"
          role="progressbar"
          aria-valuenow={status.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t("khatmaTitle")}
        >
          <div className="h-full rounded-full bg-gold-gradient transition-all" style={{ width: `${status.percent}%` }} />
        </div>
      </div>

      {status.completed ? (
        <p className="text-sm font-bold text-ink">{t("completed")}</p>
      ) : (
        <>
          <p className="text-sm text-ink-soft">
            {ramadanDay(today) === 0 ? t("before") : status.behind > 0 ? t("behind", { count: status.behind }) : t("onTrack")}
          </p>
          {status.readToday ? (
            <span className="flex items-center gap-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">
              <IconCheck className="h-4 w-4" aria-hidden="true" />
              {t("doneToday")}
            </span>
          ) : (
            <button
              onClick={() => setJuz(challenge.juz_done + challenge.goal, today)}
              disabled={saving}
              className="btn-primary w-full disabled:opacity-70 sm:w-fit"
            >
              {t("readToday")}
            </button>
          )}
        </>
      )}

      <div className="flex gap-4 text-xs font-bold text-ink-soft">
        <button onClick={() => setJuz(challenge.juz_done + 1)} disabled={saving || status.completed} className="hover:text-gold-dark disabled:opacity-40">
          + {t("addJuz")}
        </button>
        <button onClick={() => setJuz(challenge.juz_done - 1)} disabled={saving || challenge.juz_done === 0} className="hover:text-gold-dark disabled:opacity-40">
          − {t("removeJuz")}
        </button>
      </div>
    </div>
  );
}

"use client";

import { useLocale, useTranslations } from "next-intl";
import { deviceTime, formatTimeSlot, platformNow } from "@/lib/timeSlots";

// "6:00 PM your time", for someone whose clock differs from Gaza's. Renders
// nothing otherwise. Without a date (weekly circles) today's offset is used.
export default function LocalTime({ date, time }: { date?: string; time: string }) {
  const locale = useLocale();
  const t = useTranslations("Dashboard.common");
  const local = deviceTime(date ?? platformNow().iso, time);
  if (!local) return null;
  return (
    <span className="text-xs text-ink-soft">
      {t("yourLocalTime", { time: formatTimeSlot(local.hhmm, locale) })}
      {date && local.iso !== date ? ` (${local.iso})` : ""}
    </span>
  );
}

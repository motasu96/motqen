"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { deviceTime, formatTimeSlot, platformNow } from "@/lib/timeSlots";

// "6:00 PM your time", for someone whose clock differs from Gaza's. Renders
// nothing otherwise. Without a date (weekly circles) today's offset is used.
export default function LocalTime({ date, time }: { date?: string; time: string }) {
  const locale = useLocale();
  const t = useTranslations("Dashboard.common");
  // The server's clock is nobody's local time, so wait for the browser.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const local = mounted ? deviceTime(date ?? platformNow().iso, time) : null;
  if (!local) return null;
  return (
    <span className="text-xs text-ink-soft">
      {t("yourLocalTime", { time: formatTimeSlot(local.hhmm, locale) })}
      {date && local.iso !== date ? ` (${local.iso})` : ""}
    </span>
  );
}

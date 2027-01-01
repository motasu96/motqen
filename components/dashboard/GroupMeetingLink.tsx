"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { meetingProvider, normalizeMeetingUrl, updateGroupMeetingUrl } from "@/lib/supabase/meetingLinks";
import { useToast } from "@/components/Toast";
import { IconVideo } from "@/components/icons";

// Where a circle meets: its own link if it has one, otherwise the teacher's
// link, otherwise the built-in room.
export default function GroupMeetingLink({
  groupId,
  url,
  teacherUrl,
  onSaved,
}: {
  groupId: string;
  url: string | null;
  teacherUrl: string | null;
  onSaved: (url: string | null) => void;
}) {
  const t = useTranslations("Dashboard.teacher");
  const tc = useTranslations("Dashboard.common");
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(url ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    const normalized = value.trim() ? normalizeMeetingUrl(value) : null;
    if (value.trim() && !normalized) {
      showToast(t("meetingLinkInvalid"), "error");
      return;
    }
    setSaving(true);
    const ok = await updateGroupMeetingUrl(createClient(), groupId, normalized);
    setSaving(false);
    if (!ok) {
      showToast(t("errorMeetingLinkSaved"), "error");
      return;
    }
    onSaved(normalized);
    setEditing(false);
    showToast(t("toastMeetingLinkSaved"), "success");
  }

  const current = url
    ? t("groupLinkOwn", { provider: meetingProvider(url) })
    : teacherUrl
      ? t("groupLinkTeacher", { provider: meetingProvider(teacherUrl) })
      : t("groupLinkNone");

  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex items-center gap-2 text-ink-soft">
        <IconVideo className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
        <span>{current}</span>
        {!editing && (
          <button
            onClick={() => {
              setValue(url ?? "");
              setEditing(true);
            }}
            className="text-xs font-bold text-gold-dark hover:underline"
          >
            {t("groupLinkEdit")}
          </button>
        )}
      </div>
      {editing && (
        <div className="flex flex-col gap-2">
          <input
            type="url"
            dir="ltr"
            aria-label={t("groupLinkEdit")}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="https://meet.google.com/abc-defg-hij"
            className="input"
          />
          <p className="text-xs text-ink-soft">{t("groupLinkHint")}</p>
          <div className="flex gap-2">
            <button onClick={save} disabled={saving} className="btn-primary px-4 py-2 text-xs disabled:opacity-70">
              {t("saveMeetingLinkCta")}
            </button>
            <button onClick={() => setEditing(false)} className="btn-outline px-4 py-2 text-xs">
              {tc("cancel")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

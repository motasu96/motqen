"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import Script from "next/script";
import { IconVideo, IconX } from "@/components/icons";
import { useRoomPresence } from "@/lib/supabase/presence";
import { createClient } from "@/lib/supabase/client";
import { getLessonMeetingUrl, meetingProvider } from "@/lib/supabase/meetingLinks";

declare global {
  interface Window {
    JitsiMeetExternalAPI?: new (domain: string, options: Record<string, unknown>) => JitsiMeetAPI;
  }
}

type JitsiMeetAPI = {
  dispose: () => void;
  executeCommand: (command: string, ...args: unknown[]) => void;
  addEventListener: (event: string, handler: () => void) => void;
};

const PUBLIC_JITSI = "meet.jit.si";
const JITSI_DOMAIN = process.env.NEXT_PUBLIC_JITSI_DOMAIN || PUBLIC_JITSI;

// The free public server cuts calls that are embedded in another site after a
// few minutes, but not ones opened as their own page. So while we use it the
// lesson opens in its own tab; setting NEXT_PUBLIC_JITSI_DOMAIN to a server of
// our own brings back the embedded room (with the lobby).
const EMBED_ROOM = JITSI_DOMAIN !== PUBLIC_JITSI;

function sanitizeRoomName(raw: string) {
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, "");
  return `motqen-${cleaned || "lesson"}`;
}

function buildRoomUrl(room: string, displayName: string, subject: string, locale: string) {
  // Jitsi reads string values in the URL hash as quoted literals.
  const quoted = (v: string) => encodeURIComponent(JSON.stringify(v));
  const config = [
    "config.prejoinPageEnabled=true",
    "config.disableDeepLinking=true",
    `config.defaultLanguage=${quoted(locale)}`,
    `config.subject=${quoted(subject)}`,
    `userInfo.displayName=${quoted(displayName)}`,
  ].join("&");
  return `https://${JITSI_DOMAIN}/${sanitizeRoomName(room)}#${config}`;
}

export default function RoomClient({
  room,
  displayName,
  subject,
  enableLobby,
  returnTo,
  openLogOnLeave,
  role = "student",
}: {
  room: string;
  displayName: string;
  subject: string;
  enableLobby?: boolean;
  returnTo?: string;
  openLogOnLeave?: boolean;
  role?: "teacher" | "student";
}) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("Dashboard.common");
  const containerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<JitsiMeetAPI | null>(null);

  // In the separate-tab mode, "in the room" starts when the tab is opened.
  const [opened, setOpened] = useState(false);

  // The teacher's own Meet/Zoom link: undefined while it is looked up, null
  // when there is none and the built-in room is used.
  const [meetingUrl, setMeetingUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL ? await getLessonMeetingUrl(createClient(), room) : null;
      if (!cancelled) setMeetingUrl(url);
    })();
    return () => {
      cancelled = true;
    };
  }, [room]);
  const embed = EMBED_ROOM && meetingUrl === null;

  useRoomPresence(room, embed || opened ? { role, name: displayName } : null);

  // router.back() depends on this tab's history actually having a prior
  // in-app entry (a direct link, refresh, or new-tab open leaves it stuck
  // with nowhere to go, which is why leaving could silently do nothing).
  // Prefer navigating to the known page the user joined from. When the
  // teacher joined via a "log this session on leave" button, also tell
  // that page which session to auto-open for logging.
  function leave() {
    if (!returnTo) {
      router.back();
      return;
    }
    if (openLogOnLeave) {
      const separator = returnTo.includes("?") ? "&" : "?";
      router.push(`${returnTo}${separator}openLog=${encodeURIComponent(room)}`);
    } else {
      router.push(returnTo);
    }
  }

  useEffect(() => {
    if (!embed) return;
    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    function init() {
      if (cancelled || !containerRef.current || apiRef.current || !window.JitsiMeetExternalAPI) return;
      const api = new window.JitsiMeetExternalAPI(JITSI_DOMAIN, {
        roomName: sanitizeRoomName(room),
        parentNode: containerRef.current,
        width: "100%",
        height: "100%",
        lang: locale,
        userInfo: { displayName },
        configOverwrite: { prejoinPageEnabled: true, disableDeepLinking: true, defaultLanguage: locale },
        interfaceConfigOverwrite: { SHOW_JITSI_WATERMARK: false, SHOW_WATERMARK_FOR_GUESTS: false, MOBILE_APP_PROMO: false },
      });
      api.executeCommand("subject", subject);
      api.addEventListener("readyToClose", () => leave());
      api.addEventListener("videoConferenceLeft", () => leave());
      if (enableLobby) {
        api.addEventListener("videoConferenceJoined", () => {
          api.executeCommand("toggleLobby", true);
        });
      }
      apiRef.current = api;
    }

    if (window.JitsiMeetExternalAPI) {
      init();
    } else {
      pollTimer = setInterval(() => {
        if (window.JitsiMeetExternalAPI) {
          if (pollTimer) clearInterval(pollTimer);
          init();
        }
      }, 200);
    }

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      apiRef.current?.dispose();
      apiRef.current = null;
    };
  }, [embed, room, displayName, subject, enableLobby, router, locale, returnTo, openLogOnLeave]);

  return (
    <>
      {embed && <Script src={`https://${JITSI_DOMAIN}/external_api.js`} strategy="afterInteractive" />}
      <div className="flex h-screen flex-col bg-[#2E2418]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-[#FBF7EE] px-3 py-1.5 text-sm font-extrabold text-gold-dark">مُتقن</span>
            {embed && enableLobby && (
              <span className="rounded-pill bg-white/10 px-3 py-1.5 text-xs font-bold text-white/80">
                {t("protectedRoomBadge")}
              </span>
            )}
          </div>
          <button
            onClick={leave}
            className="flex items-center gap-2 rounded-pill bg-white/10 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-white/20"
          >
            <IconX className="h-4 w-4" aria-hidden="true" />
            {t("leaveRoom")}
          </button>
        </div>
        {embed ? (
          <div ref={containerRef} className="flex-1" />
        ) : (
          <div className="flex flex-1 items-center justify-center p-5">
            <div className="card flex w-full max-w-md flex-col items-center gap-4 p-8 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gold-light">
                <IconVideo className="h-8 w-8 text-gold-dark" aria-hidden="true" />
              </span>
              <h1 className="text-lg font-extrabold text-ink">{subject}</h1>
              <p className="text-sm leading-relaxed text-ink-soft">
                {opened
                  ? t("roomOpenedDesc")
                  : meetingUrl
                    ? t(role === "teacher" ? "roomReadyExternalTeacher" : "roomReadyExternal", { provider: meetingProvider(meetingUrl) })
                    : t("roomReadyDesc")}
              </p>
              {meetingUrl !== undefined && (
                <a
                  href={meetingUrl ?? buildRoomUrl(room, displayName, subject, locale)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpened(true)}
                  className={opened ? "btn-outline w-full" : "btn-primary w-full"}
                >
                  {opened ? t("roomReopen") : t("roomEnter")}
                </a>
              )}
              {opened && (
                <button onClick={leave} className="btn-primary w-full">
                  {t("roomFinished")}
                </button>
              )}
              {role === "teacher" && meetingUrl === null && <p className="text-xs leading-relaxed text-ink-soft">{t("roomTeacherHint")}</p>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

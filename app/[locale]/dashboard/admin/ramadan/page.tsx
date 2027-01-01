"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import DashboardShell from "@/components/dashboard/DashboardShell";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import { useAdminNav } from "@/components/dashboard/adminNav";
import { useAdminLogout } from "@/lib/supabase/useAdminLogout";
import { useAdminProfile } from "@/lib/supabase/useAdminProfile";
import { createClient } from "@/lib/supabase/client";
import { issueCertificate, listTeachersForCertificates, TeacherForCertificate } from "@/lib/supabase/certificates";
import { listRamadanParticipants, RamadanParticipant } from "@/lib/supabase/ramadanAdmin";
import { platformNow } from "@/lib/timeSlots";
import { useToast } from "@/components/Toast";

export default function AdminRamadanPage() {
  const adminNav = useAdminNav();
  const handleLogout = useAdminLogout();
  const { name: adminName, title: adminTitle } = useAdminProfile();
  const t = useTranslations("Ramadan");
  const ta = useTranslations("Dashboard.admin");
  const tc = useTranslations("Dashboard.common");
  const { showToast } = useToast();

  const [people, setPeople] = useState<RamadanParticipant[]>([]);
  const [teachers, setTeachers] = useState<TeacherForCertificate[]>([]);
  const [teacherId, setTeacherId] = useState("");
  const [ready, setReady] = useState(false);
  const [issuing, setIssuing] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const [rows, trs] = await Promise.all([listRamadanParticipants(supabase), listTeachersForCertificates(supabase)]);
      if (cancelled) return;
      setPeople(rows);
      setTeachers(trs);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function issue(p: RamadanParticipant, kind: "khatma" | "circle") {
    const teacher = teachers.find((x) => x.id === (p.circle?.teacherId ?? teacherId));
    if (!teacher) {
      showToast(t("pickTeacher"), "error");
      return;
    }
    setIssuing(`${p.studentId}:${kind}`);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const ok =
      Boolean(user) &&
      (await issueCertificate(supabase, {
        studentId: p.studentId,
        studentName: p.name,
        studentGender: p.gender,
        teacherId: teacher.id,
        teacherName: teacher.name,
        teacherGender: teacher.gender,
        issuedBy: user!.id,
        issuedByName: adminName,
        scope: "ramadan",
        programSlug: null,
        courseSlug: kind,
        narration: "حفص عن عاصم",
        // Whole khatmas only: 45 juz' read is one khatma.
        juzCount: kind === "khatma" && p.khatma ? Math.floor(p.khatma.juzDone / 30) * 30 : null,
        juzNames: null,
        gradePercent: null,
        gradeLabel: null,
        issuedAt: platformNow().iso,
      }));
    setIssuing(null);
    if (!ok) {
      showToast(t("issueError"), "error");
      return;
    }
    setPeople((prev) => prev.map((x) => (x.studentId === p.studentId ? { ...x, issued: { ...x.issued, [kind]: true } } : x)));
    showToast(t("issueOk"), "success");
  }

  function IssueButton({ p, kind }: { p: RamadanParticipant; kind: "khatma" | "circle" }) {
    const label = t(kind === "khatma" ? "issueKhatma" : "issueCircle");
    if (p.issued[kind]) return <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{label}: {t("issued")} ✓</span>;
    const earned = kind === "khatma" ? (p.khatma?.juzDone ?? 0) >= 30 : (p.circle?.attended ?? 0) > 0;
    if (!earned) return null;
    return (
      <button onClick={() => issue(p, kind)} disabled={issuing !== null} className="btn-outline px-3 py-1.5 text-xs disabled:opacity-60">
        {label}
      </button>
    );
  }

  return (
    <DashboardShell navItems={adminNav} userName={adminName} userSubtitle={adminTitle} onLogout={handleLogout}>
      <DashboardPageHeader title={t("adminTitle")} subtitle={t("adminSubtitle")} />
      {!ready ? null : people.length === 0 ? (
        <div className="card p-6">
          <p className="text-sm text-ink-soft">{t("noParticipants")}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="card flex flex-col gap-2 p-6">
            <label className="flex flex-col gap-2 text-sm font-bold text-ink">
              {t("teacherForCert")}
              <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className="input max-w-xs font-normal">
                <option value="">{ta("selectTeacherPlaceholder")}</option>
                {teachers.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-xs text-ink-soft">{t("khatmaNote")}</p>
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-ink-soft">
                  {(["colStudent", "colKhatma", "colCircle", "colCertificate"] as const).map((k) => (
                    <th key={k} className="p-3 text-start font-bold">
                      {t(k)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.studentId} className="border-b border-line last:border-0">
                    <td className="p-3 font-bold text-ink">{p.name || tc("dash")}</td>
                    <td className="p-3 text-ink-soft">
                      {p.khatma ? t("progress", { done: p.khatma.juzDone, total: p.khatma.goal * 30 }) : tc("dash")}
                    </td>
                    <td className="p-3 text-ink-soft">
                      {p.circle ? `${p.circle.title} · ${t("attended", { count: p.circle.attended })}` : tc("dash")}
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-2">
                        <IssueButton p={p} kind="khatma" />
                        <IssueButton p={p} kind="circle" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

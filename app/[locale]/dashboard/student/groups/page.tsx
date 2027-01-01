"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import DashboardShell from "@/components/dashboard/DashboardShell";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import StudentGroups from "@/components/dashboard/StudentGroups";
import { useStudentNav } from "@/components/dashboard/studentNav";
import { useStudentLogout } from "@/lib/supabase/useStudentLogout";
import { useStudentProfile } from "@/lib/supabase/useStudentProfile";

function StudentGroupsPageInner() {
  const studentNav = useStudentNav();
  const handleLogout = useStudentLogout();
  const { name: studentName, title: studentTitle } = useStudentProfile();
  const t = useTranslations("Dashboard.student");
  const teacherIdFilter = useSearchParams().get("teacherId");

  return (
    <DashboardShell navItems={studentNav} userName={studentName} userSubtitle={studentTitle} onLogout={handleLogout}>
      <DashboardPageHeader title={t("groupsTitle")} subtitle={t("groupsSubtitle")} />
      {teacherIdFilter && (
        <Link href="/dashboard/student/groups" className="mb-6 inline-block text-sm font-bold text-gold-dark hover:underline">
          {t("groupsShowAll")}
        </Link>
      )}
      <StudentGroups studentName={studentName} teacherIdFilter={teacherIdFilter} />
    </DashboardShell>
  );
}

// useSearchParams() isn't known at build time, so Next.js requires a
// Suspense boundary around it to keep this route statically prerenderable.
// null is the same fallback the page already shows itself while !ready.
export default function StudentGroupsPage() {
  return (
    <Suspense fallback={null}>
      <StudentGroupsPageInner />
    </Suspense>
  );
}

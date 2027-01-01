"use client";

import { useTranslations } from "next-intl";
import DashboardShell from "@/components/dashboard/DashboardShell";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import KhatmaCard from "@/components/dashboard/KhatmaCard";
import StudentGroups from "@/components/dashboard/StudentGroups";
import { useStudentNav } from "@/components/dashboard/studentNav";
import { useStudentLogout } from "@/lib/supabase/useStudentLogout";
import { useStudentProfile } from "@/lib/supabase/useStudentProfile";

export default function StudentRamadanPage() {
  const studentNav = useStudentNav();
  const handleLogout = useStudentLogout();
  const { name, title } = useStudentProfile();
  const t = useTranslations("Ramadan");

  return (
    <DashboardShell navItems={studentNav} userName={name} userSubtitle={title} onLogout={handleLogout}>
      <DashboardPageHeader title={t("pageTitle")} subtitle={t("pageSubtitle")} />
      <div className="flex flex-col gap-8">
        <KhatmaCard />
        <section>
          <h2 className="mb-2 text-lg font-extrabold text-ink">{t("circlesTitle")}</h2>
          <StudentGroups studentName={name} season />
        </section>
      </div>
    </DashboardShell>
  );
}

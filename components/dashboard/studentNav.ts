import { useTranslations } from "next-intl";
import {
  IconAward,
  IconBell,
  IconBook,
  IconChart,
  IconExam,
  IconFamily,
  IconFolder,
  IconHome,
  IconPackage,
  IconQuran,
  IconTask,
  IconTeacherBadge,
} from "@/components/icons";
import { isRamadanSeason } from "@/lib/ramadan";
import { DashboardNavItem } from "./DashboardShell";
import { HOMEWORK_ENABLED } from "@/lib/features";

export function useStudentNav(): DashboardNavItem[] {
  const t = useTranslations("Dashboard.nav");
  const tr = useTranslations("Ramadan");
  return [
    { href: "/dashboard/student", label: t("home"), icon: IconHome },
    { href: "/dashboard/student/teachers", label: t("teachers"), icon: IconTeacherBadge },
    { href: "/dashboard/student/lessons", label: t("myLessons"), icon: IconBook },
    { href: "/dashboard/student/groups", label: t("groups"), icon: IconFamily },
    ...(isRamadanSeason() ? [{ href: "/dashboard/student/ramadan", label: tr("nav"), icon: IconQuran }] : []),
    { href: "/dashboard/student/packages", label: t("myPackages"), icon: IconPackage },
    ...(HOMEWORK_ENABLED ? [{ href: "/dashboard/student/homework", label: t("homework"), icon: IconTask }] : []),
    { href: "/dashboard/student/reports", label: t("reports"), icon: IconChart },
    { href: "/dashboard/student/exams", label: t("exams"), icon: IconExam },
    { href: "/dashboard/student/archive", label: t("archive"), icon: IconFolder },
    { href: "/dashboard/student/certificates", label: t("certificates"), icon: IconAward },
    { href: "/dashboard/student/notices", label: t("notices"), icon: IconBell },
  ];
}

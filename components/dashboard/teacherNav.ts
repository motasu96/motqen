import { useTranslations } from "next-intl";
import {
  IconBell,
  IconChart,
  IconCheck,
  IconFamily,
  IconHome,
  IconTask,
  IconUsers,
  IconCalendar,
} from "@/components/icons";
import { DashboardNavItem } from "./DashboardShell";
import { HOMEWORK_ENABLED } from "@/lib/features";

export function useTeacherNav(): DashboardNavItem[] {
  const t = useTranslations("Dashboard.nav");
  return [
    { href: "/dashboard/teacher", label: t("home"), icon: IconHome },
    { href: "/dashboard/teacher/students", label: t("students"), icon: IconUsers },
    { href: "/dashboard/teacher/groups", label: t("groups"), icon: IconFamily },
    { href: "/dashboard/teacher/schedule", label: t("schedule"), icon: IconCalendar },
    { href: "/dashboard/teacher/attendance-log", label: t("attendanceLog"), icon: IconCheck },
    ...(HOMEWORK_ENABLED ? [{ href: "/dashboard/teacher/homework", label: t("homework"), icon: IconTask }] : []),
    { href: "/dashboard/teacher/reports", label: t("reports"), icon: IconChart },
    { href: "/dashboard/teacher/notices", label: t("notices"), icon: IconBell },
  ];
}

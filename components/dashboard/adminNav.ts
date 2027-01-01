import { useTranslations } from "next-intl";
import {
  IconAward,
  IconBell,
  IconChart,
  IconFolder,
  IconHome,
  IconPackage,
  IconQuran,
  IconTeacherBadge,
  IconUsers,
} from "@/components/icons";
import { isRamadanSeason } from "@/lib/ramadan";
import { DashboardNavItem } from "./DashboardShell";

export function useAdminNav(): DashboardNavItem[] {
  const t = useTranslations("Dashboard.nav");
  const tr = useTranslations("Ramadan");
  return [
    { href: "/dashboard/admin", label: t("home"), icon: IconHome },
    { href: "/dashboard/admin/teachers", label: t("teachers"), icon: IconTeacherBadge },
    { href: "/dashboard/admin/students", label: t("students"), icon: IconUsers },
    { href: "/dashboard/admin/packages", label: t("packages"), icon: IconPackage },
    ...(isRamadanSeason() ? [{ href: "/dashboard/admin/ramadan", label: tr("nav"), icon: IconQuran }] : []),
    { href: "/dashboard/admin/certificates", label: t("certificates"), icon: IconAward },
    { href: "/dashboard/admin/programs", label: t("programs"), icon: IconQuran },
    { href: "/dashboard/admin/articles", label: t("articles"), icon: IconFolder },
    { href: "/dashboard/admin/reports", label: t("reports"), icon: IconChart },
    { href: "/dashboard/admin/notices", label: t("notices"), icon: IconBell },
  ];
}

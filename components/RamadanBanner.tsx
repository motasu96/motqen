import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ramadanDay } from "@/lib/ramadan";

// Shown until the last day of Ramadan.
export default function RamadanBanner({ href }: { href: string }) {
  const t = useTranslations("Ramadan");
  if (ramadanDay() > 30) return null;
  return (
    <div className="card flex flex-col gap-4 border-gold bg-gold-light p-6 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-lg font-extrabold text-ink">{t("bannerTitle")}</h2>
        <p className="text-sm text-ink">{t("bannerDesc")}</p>
      </div>
      <Link href={href} className="btn-primary shrink-0 justify-center">
        {t("bannerCta")}
      </Link>
    </div>
  );
}
